"""RAG (Retrieval-Augmented Generation) service for vector search and context retrieval.

Uses the deterministic `embeddings.embed_text` (stdlib, no API key) so retrieval
works offline with pgvector not installed. When pgvector/PostgreSQL is live,
the same JSON-stored embeddings stay compatible; `ponytail:` swap to the
`Vector` type + `<=>` operator when the corpus outgrows Python-side cosine.
"""

from __future__ import annotations

import json
from typing import List, Dict, Optional
from uuid import UUID

from sqlalchemy.orm import Session
from sqlalchemy import select

from models import VectorStore, Symptom, Diagnosis, DiagnosisPartMap, SparePart, SymptomDiagnosisMap
from app.services.embeddings import embed_text, cosine

# Ponytail: this is stdlib cosine over JSON-stored vectors. When pgvector is
# installed on PostgreSQL, swap to SQL `embedding <=> :vec` ordering with an
# HNSW index — the in-memory path stays as fallback for SQLite/tests.


def _get_embedding(db: Session, symptom: Symptom) -> Optional[List[float]]:
    """Return a usable embedding for `symptom`, computing+storing if missing."""
    if symptom.embedding is None:
        symptom.embedding = embed_text(symptom.description)
        db.add(symptom)
        db.flush()
    return symptom.embedding


class RAGService:
    """Vector search and knowledge retrieval service."""

    def search_similar_symptoms(
        self,
        db: Session,
        query_text: str,
        top_k: int = 5,
        confidence_threshold: float = 0.05,
        vehicle_context: Optional[str] = None,
    ) -> List[Dict]:
        """
        Search for similar symptoms using pgvector-style similarity (computed
        in Python over JSON-stored embeddings so it works on SQLite too).

        Returns dicts with `symptom_id`, `symptom_code`, `description`,
        `category`, `confidence` (cosine similarity, clamped 0..1).
        """
        query_vector = embed_text(
            f"{query_text} {vehicle_context or ''}".strip()
        )
        symptoms = db.execute(select(Symptom)).scalars().all()

        scored = []
        for symptom in symptoms:
            vec = _get_embedding(db, symptom)
            sim = cosine(query_vector, vec)
            if sim >= confidence_threshold:
                scored.append({
                    "symptom_id": str(symptom.id),
                    "symptom_code": symptom.symptom_code,
                    "description": symptom.description,
                    "category": symptom.category,
                    "confidence": round(sim, 4),
                })

        scored.sort(key=lambda s: s["confidence"], reverse=True)
        return scored[:top_k]

    def retrieve_diagnosis_context(
        self,
        db: Session,
        symptom_ids: List[UUID],
        symptom_similarity: Optional[Dict[str, float]] = None,
        top_k: int = 3,
    ) -> Dict:
        """
        Retrieve related diagnoses and recommendations for symptoms.

        Joins `SymptomDiagnosisMap` so each candidate diagnosis carries its
        mapped confidence weight blended with the symptom similarity score.
        Deduplicates by diagnosis id and orders by blended score descending.

        Args:
            db: Database session
            symptom_ids: List of symptom UUIDs
            symptom_similarity: map symptom_id -> similarity (0..1)
            top_k: Max diagnoses returned
        """
        symptom_similarity = symptom_similarity or {}
        context = {
            "diagnoses": [],
            "spare_parts": [],
            "repair_hints": [],
        }

        str_ids = [str(sid) for sid in symptom_ids]
        if not str_ids:
            return context

        rows = db.execute(
            select(
                Diagnosis,
                SymptomDiagnosisMap.confidence_weight,
            )
            .join(
                SymptomDiagnosisMap,
                SymptomDiagnosisMap.diagnosis_id == Diagnosis.id,
            )
            .where(SymptomDiagnosisMap.symptom_id.in_(str_ids))
        ).all()

        blended: Dict[str, dict] = {}
        for diagnosis, weight in rows:
            did = str(diagnosis.id)
            score = float(weight or 0.5)
            # boost by symptom similarity for diagnosis-linked symptom ids
            max_sim = max(
                (symptom_similarity.get(sid, 0.0) for sid in str_ids),
                default=0.0,
            )
            score = min(1.0, score * 0.6 + max_sim * 0.4)

            if did not in blended or score > blended[did]["confidence"]:
                blended[did] = {
                    "title": diagnosis.title,
                    "explanation": diagnosis.technical_explanation,
                    "severity": diagnosis.severity_level.value,
                    "repair_steps": diagnosis.repair_steps or [],
                    "confidence": round(score, 4),
                    "_id": did,
                }

        ranked = sorted(blended.values(), key=lambda d: d["confidence"], reverse=True)[:top_k]

        for d in ranked:
            context["diagnoses"].append({
                k: v for k, v in d.items() if k != "_id"
            })

        # Parts from top diagnoses only, dedup by part id
        seen_parts: set[str] = set()
        for d in ranked:
            parts_result = db.execute(
                select(SparePart, DiagnosisPartMap.is_primary)
                .join(DiagnosisPartMap)
                .filter(DiagnosisPartMap.diagnosis_id == d["_id"])
            )
            for part, is_primary in parts_result.all():
                pid = str(part.id)
                if pid in seen_parts:
                    continue
                seen_parts.add(pid)
                context["spare_parts"].append({
                    "part_id": pid,
                    "part_name": part.part_name,
                    "part_number": part.part_number,
                    "category": part.brand or "Unknown",
                    "price_range": f"{part.price_min or 0}-{part.price_max or 0}",
                    "is_primary": bool(is_primary),
                    "search_keyword": part.search_keyword or part.part_name,
                })

        return context

    def store_embedding(
        self,
        db: Session,
        text_chunk: str,
        source: str,
        embedding: Optional[List[float]] = None,
        metadata: Optional[Dict] = None,
    ) -> UUID:
        """Store text chunk with embedding for future retrieval."""
        vs = VectorStore(
            text_chunk=text_chunk,
            source=source,
            embedding=embedding,
            metadata=metadata or {},
        )
        db.add(vs)
        db.flush()
        return vs.id


def get_rag_service() -> RAGService:
    """Dependency injection for RAG service."""
    return RAGService()
