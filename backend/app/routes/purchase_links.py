"""Endpoint link pembelian via pencarian keyword (Issue #42).

- GET  /api/v1/parts/purchase-links — daftar link pencarian per spare part
- POST /api/v1/parts/purchase-links/click — catat event klik analitik
- GET  /api/v1/parts/purchase-links/summary — ringkasan klik (admin)

Tanpa API key; estimasi harga & ketersediaan hanya dari data DB.
"""
from __future__ import annotations

from hashlib import sha256
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import decode_access_token
from app.database import get_db
from app.services.purchase_links import (
    build_search_url,
    click_summary,
    extract_keywords,
    purchase_links_for_parts,
    track_purchase_link_click,
)
from models import PurchaseLinkClick, SparePart, User

router = APIRouter(prefix="/api/v1/parts", tags=["purchase-links"])


class PurchaseLinksRequest(BaseModel):
    diagnosis_id: Optional[str] = Field(None, description="ID diagnosis yang dijadikan acak kata kunci")
    part_ids: Optional[list[str]] = Field(None, description="Daftar ID spare part")
    keywords: Optional[list[str]] = Field(None, description="Daftar kata kunci langsung")
    platform: str = Field("google", description="google | bing | duckduckgo")


class PurchaseLinkOut(BaseModel):
    spare_part_id: Optional[str] = None
    part_name: Optional[str] = None
    keyword: str
    search_url: str
    platform: str
    price_min: Optional[float] = None
    price_max: Optional[float] = None
    availability: str


class ClickRecordRequest(BaseModel):
    spare_part_id: Optional[str] = None
    keyword: str = Field(..., min_length=1)
    platform: str = Field("google")
    ip_hash: Optional[str] = None
    ua: Optional[str] = None


class ClickRecordOut(BaseModel):
    id: str


class ClickSummaryOut(BaseModel):
    keyword: str
    platform: str
    clicks: int


def _current_user(
    authorization: Optional[str] = Header(None, alias="Authorization"),
    db: Session = Depends(get_db),
) -> dict:
    if not authorization:
        return {"role": "user"}
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return {"role": "user"}
    try:
        data = decode_access_token(token)
    except ValueError:
        return {"role": "user"}
    user_id = data.get("sub")
    if not user_id:
        return {"role": "user"}
    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if not user:
        return {"role": "user"}
    return {"role": user.role, "id": user.id}


def _require_admin(user: dict) -> None:
    if user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Hanya admin")


def _ip_hash(request: Request) -> str:
    ip = request.client.host if request.client else "unknown"
    return sha256(ip.encode()).hexdigest()


@router.get("/purchase-links", response_model=list[PurchaseLinkOut])
@router.post("/purchase-links", response_model=list[PurchaseLinkOut])
def get_purchase_links(
    request: Request,
    body: Optional[PurchaseLinksRequest] = None,
    diagnosis_id: Optional[str] = Query(None, description="ID diagnosis"),
    part_ids: Optional[str] = Query(None, description="Daftar ID spare part (comma-separated)"),
    keywords: Optional[str] = Query(None, description="Daftar kata kunci (comma-separated)"),
    platform: str = Query("google", description="google | bing | duckduckgo"),
    authorization: Optional[str] = Header(None, alias="Authorization"),
    db: Session = Depends(get_db),
):
    """Daftar link pencarian pembelian per spare part/keyword.

    Diterima: diagnosis_id (ekstraksi keyword dari parts yang terhubung),
    part_ids, atau keywords. Tanpa autentikasi wajib; token hanya untuk
    informasi.
    """
    pid_list: Optional[list[str]] = None
    kw_list: Optional[list[str]] = None

    if body is not None:
        diagnosis_id = body.diagnosis_id or diagnosis_id
        if body.part_ids is not None:
            pid_list = list(body.part_ids)
        if body.keywords is not None:
            kw_list = list(body.keywords)
        platform = body.platform or platform

    if not diagnosis_id and pid_list is None and kw_list is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="diagnosis_id, part_ids, atau keywords wajib diisi",
        )

    if platform not in ("google", "bing", "duckduckgo"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="platform tidak didukung",
        )

    if pid_list is None and part_ids:
        pid_list = [p.strip() for p in part_ids.split(",") if p.strip()]
    if kw_list is None and keywords:
        kw_list = [k.strip() for k in keywords.split(",") if k.strip()]

    links = purchase_links_for_parts(
        db,
        diagnosis_id=diagnosis_id,
        part_ids=pid_list,
        keywords=kw_list,
        platform=platform,
    )
    return links


@router.post("/purchase-links/click", response_model=ClickRecordOut, status_code=status.HTTP_201_CREATED)
def record_click(
    body: ClickRecordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> ClickRecordOut:
    """Catat event klik link pembelian untuk analitik."""
    click_id = track_purchase_link_click(
        db,
        keyword=body.keyword,
        platform=body.platform,
        spare_part_id=body.spare_part_id,
        ip_hash=body.ip_hash or _ip_hash(request),
        ua=body.ua,
    )
    db.commit()
    return ClickRecordOut(id=click_id)


@router.get("/purchase-links/summary", response_model=list[ClickSummaryOut])
def purchase_links_summary(
    db: Session = Depends(get_db),
    authorization: Optional[str] = Header(None, alias="Authorization"),
) -> list[ClickSummaryOut]:
    """Ringkasan klik per keyword/platform (admin only)."""
    _require_admin(_current_user(authorization, db))
    return click_summary(db)
