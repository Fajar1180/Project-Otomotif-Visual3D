"""User configuration routes."""

from __future__ import annotations

import json

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.auth import get_current_user
from app.database import get_db
from sqlalchemy.orm import Session


router = APIRouter(prefix="/me", tags=["user-config"])


class ConfigurationUpdate(BaseModel):
    config_id: str = Field(..., description="Configuration UUID")
    selected_parts: list[str] = Field(
        ..., description="List of selected part IDs/strings"
    )


def _bearer_credentials(request: Request) -> str:
    """Extract Bearer token from Authorization header."""
    auth = request.headers.get("Authorization", "")
    parts = auth.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1]
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"error": "MISSING_AUTH", "message": "Missing authorization header"},
    )


@router.post(
    "/configuration",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Simpan konfigurasi pengguna",
)
def save_configuration(
    request: Request,
    payload: ConfigurationUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Simpan konfigurasi pengguna (config_id + selected_parts).

    Menggunakan JWT untuk otentikasi. Mengembalikan config_id yang diterima.
    """
    # Validasi sederhana: pasti config_id adalah uuid yang valid
    import uuid as _uuid_mod

    try:
        _uuid_mod.UUID(payload.config_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_CONFIG_ID", "message": "config_id harus berupa UUID valid"},
        )

    # TODO: Simpan konfigurasi ke database terkait user_id = current_user["sub"]
    # Contoh: db.add(UserConfiguration(...))

    return {"config_id": payload.config_id}
