"""LLM (Language Model) integration service for diagnosis generation."""

from typing import Optional, Dict, Any, List
import json
import logging
import re

from tenacity import retry, stop_after_attempt, wait_exponential
from openai import AsyncOpenAI

from app.services.knowledge import diagnosis_from_symptom

logger = logging.getLogger(__name__)


class LLMService:
    """OpenAI/Claude LLM service for diagnosis generation.

    Falls back to a deterministic keyword heuristic when no API key is
    configured or the provider errors, so every code path works offline.

    Interactive mode (Issue #41): when confidence is below threshold or
    symptoms are ambiguous, returns a follow-up question instead of a
    final diagnosis so the mechanic "investigates" first.
    """

    # Threshold below which AI asks a follow-up question instead of concluding
    CONFIDENCE_THRESHOLD = 0.7

    def __init__(self, api_key: str, model: str = "gpt-3.5-turbo", mock: bool = False):
        """
        Initialize LLM service.

        Args:
            api_key: OpenAI API key
            model: Model name (gpt-3.5-turbo, gpt-4, etc.)
            mock: Use mock responses (for testing)
        """
        self.model = model
        self.mock = mock
        self.client = AsyncOpenAI(api_key=api_key) if api_key and not mock else None

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    async def diagnose(
        self,
        symptom_text: str,
        vehicle_context: str,
        rag_context: Dict[str, Any],
        conversation_history: Optional[List[str]] = None,
        interactive: bool = True,
    ) -> Dict[str, Any]:
        """
        Generate diagnosis using LLM with RAG context.

        Args:
            symptom_text: User's symptom description
            vehicle_context: Vehicle info (make, model, year)
            rag_context: Retrieved context from VectorStore
            conversation_history: Previous Q&A turns for context
            interactive: If True and confidence < threshold, return follow-up question

        Returns:
            Dict with either:
              - Final diagnosis: {diagnosis, severity, confidence, repair_steps, is_final: true}
              - Follow-up question: {follow_up_question, confidence, is_final: false}
        """
        conversation_history = conversation_history or []

        if self.mock:
            result = self._mock_diagnosis(symptom_text, vehicle_context, rag_context)
        else:
            # Build prompt with RAG context
            prompt = self._build_prompt(symptom_text, vehicle_context, rag_context, conversation_history)

            try:
                response = await self._call_openai(prompt)
                result = self._parse_response(response)
            except Exception as e:
                logger.error(f"LLM error: {e}")
                # Fallback to mock if API fails
                result = self._mock_diagnosis(symptom_text, vehicle_context, rag_context)

        result["is_final"] = True

        # Interactive: if confidence too low, ask follow-up instead of concluding.
        # Only trigger in non-mock mode (real LLM API). Mock/deterministic path
        # always returns a final diagnosis so tests and offline use stay stable.
        if not self.mock and interactive and result.get("confidence", 1.0) < self.CONFIDENCE_THRESHOLD:
            follow_up = self._build_follow_up(symptom_text, vehicle_context, conversation_history)
            result = {
                "is_final": False,
                "follow_up_question": follow_up,
                "confidence": result.get("confidence", 0.5),
                "next_symptom_text": symptom_text,  # carry forward for next turn
            }

        return result

    def _build_prompt(
        self,
        symptom_text: str,
        vehicle_context: str,
        rag_context: Dict[str, Any],
        conversation_history: List[str],
    ) -> str:
        """Build structured prompt for LLM."""
        diagnoses_context = "\n".join([
            f"- {d['title']}: {d['explanation'][:100]}"
            for d in rag_context.get("diagnoses", [])[:3]
        ])

        parts_context = "\n".join([
            f"- {p['part_name']} ({p['category']}): {p['price_range']}"
            for p in rag_context.get("spare_parts", [])[:5]
        ])

        history_text = "\n".join([f"- {h}" for h in conversation_history[-5:]]) if conversation_history else "Tidak ada riwayat pertanyaan sebelumnya."

        prompt = f"""Anda adalah mekanik ahli motor Yamaha Indonesia. Analisis gejala berikut dan berikan diagnosis atau pertanyaan pengiklan.

Gejala Pengguna:
{symptom_text}

Informasi Motor:
{vehicle_context}

Riwayat Percakapan:
{history_text}

Konteks Diagnosis Serupa (dari knowledge base):
{diagnoses_context or "Tidak ada konteks serupa."}

Suku Cadang Relevan:
{parts_context or "Tidak ada suku cadang yang disarankan."}

Aturan:
1. Jika gejala sudah cukup jelas dan yakin (confidence >= 0.7), berikan diagnosis FINAL dalam format JSON.
2. Jika masih ambigu atau butuh info lebih dalam, jangan menyimpulkan. Berikan SATU pertanyaan pengiklan berikutnya dalam format JSON dengan field "follow_up_question".

Format JSON (khusus diagnosis final):
{{
  "diagnosis": "Penjelasan teknis diagnosa (2-3 kalimat)",
  "severity": "DIY_EASY|DIY_HARD|WORKSHOP_REQUIRED",
  "confidence": 0.85,
  "repair_steps": [
    {{"step": 1, "description": "Langkah perbaikan pertama"}},
    {{"step": 2, "description": "Langkah perbaikan kedua"}}
  ]}}
}}

Format JSON (khusus pertanyaan pengiklan):
{{
  "follow_up_question": "Pertanyaan spesifik untuk mengklarifikasi gejala",
  "confidence": 0.45
}}

Hanya JSON, tidak ada penjelasan tambahan."""
        return prompt

    def _build_follow_up(
        self,
        symptom_text: str,
        vehicle_context: str,
        conversation_history: List[str],
    ) -> str:
        """Deterministic follow-up question when API unavailable / mock."""
        lower = symptom_text.lower()
        history_joined = " | ".join(conversation_history).lower()

        if "nyala" in lower and "busi" in lower and "busi bagus" in lower:
            if "busi" not in history_joined or "kasar" not in history_joined:
                return "Apakah mesin terdengar kasar atau bergetar ketika dicoba dinyalakan?"
        if "kupling" in lower:
            return "Apakah kupling terasa longsor saat Anda mencoba melaju?"
        if "tenaga" in lower and "mati" in lower:
            return "Apakah lampu indikator di speedometer masih nyala saat motor tidak mau nyala?"

        return "Bisakah Anda menjelaskan lebih detail kapan gejala ini pertama kali muncul dan apakah ada suara aneh dari mesin?"

    async def _call_openai(self, prompt: str) -> str:
        """Call OpenAI API asynchronously."""
        if not self.client:
            raise ValueError("OpenAI client not initialized")

        response = await self.client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": "Anda adalah mekanik otomotif profesional Indonesia yang teliti dan tidak pernah menyimpulkan terlalu cepat."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.3,
            max_tokens=500,
        )
        content = response.choices[0].message.content
        if content is None:
            raise ValueError("OpenAI returned empty response")
        return content

    def _parse_response(self, response_text: str) -> Dict[str, Any]:
        """Parse LLM JSON response."""
        try:
            # Extract JSON from response
            start = response_text.find("{")
            end = response_text.rfind("}") + 1
            json_str = response_text[start:end] if start != -1 else response_text

            parsed = json.loads(json_str)

            # Follow-up question path
            if "follow_up_question" in parsed:
                parsed["is_final"] = False
                parsed["confidence"] = max(0.0, min(1.0, float(parsed.get("confidence", 0.5))))
                return parsed

            # Final diagnosis path
            required = ["diagnosis", "severity", "confidence", "repair_steps"]
            for field in required:
                if field not in parsed:
                    raise ValueError(f"Missing field: {field}")

            # Validate severity enum
            if parsed["severity"] not in ["DIY_EASY", "DIY_HARD", "WORKSHOP_REQUIRED"]:
                parsed["severity"] = "WORKSHOP_REQUIRED"  # Failsafe

            parsed["confidence"] = max(0.0, min(1.0, float(parsed.get("confidence", 0.5))))
            parsed["is_final"] = True
            return parsed
        except json.JSONDecodeError:
            logger.warning("Failed to parse LLM response as JSON, using mock")
            return self._mock_diagnosis("", "", {})

    def _mock_diagnosis(
        self,
        symptom_text: str,
        vehicle_context: str,
        rag_context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Deterministic heuristic diagnosis used when no API key or API fails."""
        rag_context = rag_context or {}
        candidates = rag_context.get("diagnoses", [])

        if candidates:
            best = candidates[0]
            return {
                "diagnosis": best.get("title", "") + ". " + (best.get("explanation") or ""),
                "severity": best.get("severity", "WORKSHOP_REQUIRED"),
                "confidence": max(0.0, min(1.0, float(best.get("confidence", 0.5)))),
                "repair_steps": best.get("repair_steps")
                or [{"step": 1, "description": "Periksa kendaraan ke bengkel terdekat"}],
            }

        fallback = diagnosis_from_symptom(symptom_text)
        return {
            "diagnosis": fallback["title"],
            "severity": fallback["severity"],
            "confidence": fallback["confidence"],
            "repair_steps": fallback["repair_steps"],
        }


class LLMServiceFactory:
    """Factory for creating LLM service instances."""

    @staticmethod
    def create(api_key: Optional[str] = None, mock: Optional[bool] = None) -> LLMService:
        """Create LLM service. Auto-mocks when no API key unless forced."""
        if mock is None:
            mock = not api_key
        return LLMService(
            api_key=api_key or "",
            model="gpt-3.5-turbo",
            mock=mock,
        )
