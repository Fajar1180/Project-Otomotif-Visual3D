"""Diagnosis orchestration service.

Pipeline: validate → vehicle context → RAG retrieval → LLM/heuristic diagnosis
→ store DiagnosticResult → parts recommendations → workshops (only when
WORKSHOP_REQUIRED) → response.

No API key → LLMService auto-mocks into a deterministic keyword heuristic, so
every code path works offline.
"""

from typing import Optional
from uuid import UUID

from sqlalchemy.orm import Session
from sqlalchemy import select

from models import DiagnosticResult
from app.schemas import (
    DiagnosisAnalyzeRequest,
    DiagnosisAnalyzeResponse,
    RepairStepResponse,
    PartRecommendation,
    WorkshopRecommendation,
    AlternativeDiagnosis,
)
from app.services.rag import RAGService
from app.services.llm import LLMService
from app.services.cache import dx_cache
from app.services.knowledge import diagnosis_from_symptom
from app.services.purchase_links import build_search_url


def _cache_key(request: DiagnosisAnalyzeRequest) -> str:
    norm = " ".join((request.symptom_text or "").lower().split())
    return f"dx:{norm}|{request.vehicle_make or ''}|{request.vehicle_model or ''}|{request.vehicle_year or ''}|{request.vehicle_id or ''}"


class DiagnosisService:
    """Orchestrate diagnosis pipeline."""

    def __init__(self, rag_service: RAGService, llm_service: LLMService):
        self.rag = rag_service
        self.llm = llm_service

    async def analyze(
        self,
        db: Session,
        request: DiagnosisAnalyzeRequest,
    ) -> DiagnosisAnalyzeResponse:
        # Step 1: vehicle context string
        vehicle_context = self._build_vehicle_context(request)

        # Step 2: RAG search for similar symptoms
        similar_symptoms = self.rag.search_similar_symptoms(
            db,
            request.symptom_text,
            top_k=5,
            vehicle_context=vehicle_context,
        )
        symptom_ids = [UUID(s["symptom_id"]) for s in similar_symptoms]
        sim_map = {s["symptom_id"]: s["confidence"] for s in similar_symptoms}

        # Step 3: retrieve diagnosis context (weighted by similarity)
        rag_context = self.rag.retrieve_diagnosis_context(
            db,
            symptom_ids,
            symptom_similarity=sim_map,
            top_k=3,
        )

        # Step 4: LLM (or deterministic heuristic when no API key)
        llm_result = await self.llm.diagnose(
            symptom_text=request.symptom_text,
            vehicle_context=vehicle_context,
            rag_context=rag_context,
            conversation_history=request.conversation_history or [],
            interactive=True,
        )

        # Step 5: coerce/validate fields
        if not llm_result.get("is_final"):
            # Interactive: return follow-up question instead of final diagnosis
            return DiagnosisAnalyzeResponse(
                diagnosis_id=None,
                is_final=False,
                follow_up_question=llm_result["follow_up_question"],
                confidence_score=llm_result.get("confidence", 0.5),
                technical_explanation="",
                repair_steps=[],
                alternatives=[],
            )

        conclusion = llm_result.get("conclusion") or llm_result.get("diagnosis") or ""
        technical_explanation = llm_result.get("technical_explanation") or conclusion
        severity_level = self._coerce_severity(
            str(llm_result.get("severity_level") or llm_result.get("severity") or "WORKSHOP_REQUIRED")
        )
        confidence_score = max(
            0.0,
            min(1.0, float(llm_result.get("confidence_score", llm_result.get("confidence", 0.5)))),
        )
        repair_steps = self._normalize_repair_steps(llm_result.get("repair_steps"))

        # Alternatives: other candidate diagnoses with their own confidence
        alternatives = self._build_alternatives(rag_context, llm_result.get("diagnosis", ""))

        # Step 6: store audit row
        diagnostic_result = DiagnosticResult(
            symptom_text=request.symptom_text,
            diagnosis=conclusion,
            severity=severity_level,
            confidence_score=confidence_score,
            repair_steps=[s.model_dump() for s in repair_steps],
        )
        db.add(diagnostic_result)
        db.flush()

        # Step 7: recommendations
        recommended_parts = self._fetch_parts_recommendations(
            rag_context.get("spare_parts", [])[:5],
        )
        recommended_workshops = self._fetch_workshops_recommendations(
            rag_context.get("workshops", []),
        )
        if severity_level == "WORKSHOP_REQUIRED":
            recommended_workshops = self._fetch_workshops_from_service(
                db, request, recommended_workshops
            )

        return DiagnosisAnalyzeResponse(
            diagnosis_id=diagnostic_result.id,
            conclusion=conclusion,
            severity_level=severity_level,
            confidence_score=confidence_score,
            technical_explanation=technical_explanation,
            repair_steps=repair_steps,
            recommended_parts=recommended_parts,
            recommended_workshops=recommended_workshops,
            alternatives=alternatives,
        )

    @staticmethod
    def _coerce_severity(value: str) -> str:
        valid = {"DIY_EASY", "DIY_HARD", "WORKSHOP_REQUIRED"}
        return value if value in valid else "WORKSHOP_REQUIRED"

    @staticmethod
    def _build_alternatives(
        rag_context: dict, primary_title: str
    ) -> list:
        alts = []
        for d in rag_context.get("diagnoses", []):
            title = d.get("title", "")
            if not title or title == primary_title:
                continue
            alts.append(
                {
                    "title": title,
                    "severity_level": d.get("severity", "WORKSHOP_REQUIRED"),
                    "confidence_score": max(0.0, min(1.0, float(d.get("confidence", 0.5)))),
                }
            )
        return alts[:3]

    @staticmethod
    def _normalize_repair_steps(raw_steps) -> list:
        normalized = []
        for idx, item in enumerate(raw_steps or [], 1):
            if isinstance(item, dict):
                description = item.get("description") or item.get("text") or ""
                step = item.get("step", idx)
                try:
                    step = int(step)
                except (TypeError, ValueError):
                    step = idx
            else:
                description, step = str(item), idx
            if description:
                normalized.append(RepairStepResponse(step=step, description=description))
        return normalized

    @staticmethod
    def _build_vehicle_context(request: DiagnosisAnalyzeRequest) -> str:
        if request.vehicle_id:
            return f"ID: {request.vehicle_id}"
        parts = []
        if request.vehicle_make:
            parts.append(request.vehicle_make)
        if request.vehicle_model:
            parts.append(request.vehicle_model)
        if request.vehicle_year:
            parts.append(f"({request.vehicle_year})")
        return " ".join(parts) or "Kendaraan tidak ditentukan"

    @staticmethod
    def _fetch_parts_recommendations(spare_parts: list) -> list:
        recommendations = []
        for part in spare_parts[:5]:
            try:
                part_id = UUID(part.get("part_id", "")) if part.get("part_id") else UUID(int=0)
            except (ValueError, AttributeError):
                part_id = UUID(int=0)
            recommendations.append(
                PartRecommendation(
                    part_id=part_id,
                    part_name=part.get("part_name", "Unknown Part"),
                    brand=part.get("brand", "Generic"),
                    price_estimate=part.get("price_range", "0"),
                    search_keyword=part.get("search_keyword") or part.get("part_name", "Unknown Part"),
                    search_url=build_search_url(
                        part.get("search_keyword") or part.get("part_name", "Unknown Part")
                    ),
                    is_primary=bool(part.get("is_primary")),
                )
            )
        return recommendations

    def _fetch_workshops_recommendations(self, workshops: list) -> list:
        recommendations = []
        for idx, w in enumerate(workshops[:3], 1):
            recommendations.append(
                WorkshopRecommendation(
                    workshop_id=UUID(w.get("workshop_id", str(UUID(int=idx)))),
                    name=w.get("name", f"Bengkel {idx}"),
                    address=w.get("address", "-"),
                    distance_km=float(w.get("distance_km") or 0),
                    rating=float(w.get("rating") or 0),
                    phone=w.get("phone", "-"),
                    opnavi_map_url=w.get("opnavi_map_url") or "",
                )
            )
        return recommendations

    def _fetch_workshops_from_service(
        self,
        db: Session,
        request: DiagnosisAnalyzeRequest,
        current: list,
    ) -> list:
        from app.routes.workshops import list_workshops

        lat = float(request.latitude) if request.latitude is not None else None
        lng = float(request.longitude) if request.longitude is not None else None
        result = list_workshops(
            db=db,
            lat=lat,
            lng=lng,
            radius_km=25.0,
            specialty=None,
            min_rating=0.0,
        )
        workshops = (result or {}).get("data", [])[:3]
        return self._fetch_workshops_recommendations(workshops)


def get_diagnosis_service(
    db: Session,
    rag_service: RAGService,
    llm_service: LLMService,
) -> DiagnosisService:
    return DiagnosisService(rag_service, llm_service)
