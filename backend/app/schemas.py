"""Pydantic schemas for M2 diagnosis API."""
from typing import Literal, Optional, List
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DiagnosisAnalyzeRequest(BaseModel):
    """M2: Diagnosis analyze endpoint request (with optional vehicle context)."""
    symptom_text: str = Field(..., min_length=10, max_length=2000, description="Description of vehicle symptoms")
    vehicle_id: Optional[UUID] = Field(None, description="Saved vehicle ID (optional for new users)")
    vehicle_make: Optional[str] = Field(None, min_length=1, max_length=100, description="Vehicle brand if no saved vehicle")
    vehicle_model: Optional[str] = Field(None, min_length=1, max_length=100, description="Vehicle model")
    vehicle_year: Optional[int] = Field(None, ge=1900, le=2100, description="Vehicle year")
    latitude: Optional[float] = Field(None, description="User latitude (for nearest workshop lookup)")
    longitude: Optional[float] = Field(None, description="User longitude (for nearest workshop lookup)")
    conversation_history: Optional[List[str]] = Field(
        default_factory=list,
        description="Previous Q&A turns for interactive diagnosis context",
    )


class RepairStepResponse(BaseModel):
    """Individual repair step."""
    step: int = Field(..., ge=1, description="1-based step number")
    description: str = Field(..., description="What to do in this step")


class RecommendationResponse(BaseModel):
    """Recommendation for parts/services."""
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    part_name: str
    part_category: str
    part_description: Optional[str] = None
    estimated_cost: Optional[float] = None
    urgency: str
    priority: int
    search_url: Optional[str] = None


class PartRecommendation(BaseModel):
    """Recommended spare part with keyword search link (Issue #42)."""
    part_id: UUID = Field(default_factory=UUID, description="Unique part identifier")
    part_name: str = Field(..., description="Name of the spare part")
    brand: str = Field(..., description="Brand/manufacturer")
    price_estimate: str = Field(..., description="Estimated price in IDR")
    search_keyword: str = Field(..., description="Keyword untuk pencarian di mesin pencari")
    search_url: str = Field(..., description="URL pencarian (Google default)")
    is_primary: bool = Field(default=False, description="Whether this is the primary recommendation")


class WorkshopRecommendation(BaseModel):
    """Recommendation for a workshop."""
    workshop_id: UUID = Field(default_factory=UUID, description="Unique workshop identifier")
    name: str = Field(..., description="Workshop name")
    address: str = Field(..., description="Street address")
    distance_km: float = Field(..., ge=0, description="Distance from user in km")
    rating: float = Field(..., ge=0, le=5, description="Average rating 0-5")
    phone: str = Field(..., description="Contact phone number")
    opnavi_map_url: str = Field(..., description="Opnavi Maps URL")


class AlternativeDiagnosis(BaseModel):
    """Candidate diagnosis alternative with its own confidence score."""
    title: str = Field(..., description="Diagnosis title")
    severity_level: str = Field(..., description="DIY_EASY | DIY_HARD | WORKSHOP_REQUIRED")
    confidence_score: float = Field(..., ge=0.0, le=1.0, description="Confidence 0.0-1.0")


class DiagnosisAnalyzeResponse(BaseModel):
    """M3: Diagnosis analyze endpoint response (conform to API spec v1).

    When is_final is false, the response carries a follow_up_question instead of
    a final diagnosis — the frontend should prompt the user and resubmit with
    the additional detail.
    """
    diagnosis_id: Optional[UUID] = None
    is_final: bool = Field(True, description="True if final diagnosis, false if follow-up needed")
    follow_up_question: Optional[str] = Field(None, description="Question to clarify symptoms when not final")
    conclusion: str = Field("", description="Technical diagnosis explanation (final conclusion)")
    severity_level: Literal["DIY_EASY", "DIY_HARD", "WORKSHOP_REQUIRED"] = Field(
        "WORKSHOP_REQUIRED", description="Severity level: DIY_EASY, DIY_HARD, WORKSHOP_REQUIRED"
    )
    confidence_score: float = Field(..., ge=0.0, le=1.0, description="Confidence 0.0-1.0")
    technical_explanation: str = Field(..., description="Detailed technical explanation")
    repair_steps: List[RepairStepResponse] = Field(default_factory=list, description="Step-by-step repair instructions")
    recommended_parts: List[PartRecommendation] = Field(default_factory=list, description="Recommended spare parts with keyword search links")
    recommended_workshops: List[WorkshopRecommendation] = Field(default_factory=list, description="Recommended workshops (may be empty if server not configured)")
    alternatives: List["AlternativeDiagnosis"] = Field(default_factory=list, description="Other candidate diagnoses, each with its own confidence score")
