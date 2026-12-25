"""Workshop directory routes."""
from __future__ import annotations

import math
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from models import Workshop

# Opnavi Maps Platform integration (Issue #43)
OPNAVI_BASE = "https://maps.opnavi.id"
OPNAVI_MAP_URL_TEMPLATE = f"{OPNAVI_BASE}/maps?q={{lat}},{{lng}}&z=15"
OPNAVI_STATIC_URL_TEMPLATE = (
    f"{OPNAVI_BASE}/static?center={{lat}},{{lng}}&zoom=15&size=600x400"
)

router = APIRouter(prefix="/api/v1/workshops", tags=["workshops"])


class WorkshopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    phone: Optional[str] = None
    specialties: Optional[List[str]] = None
    rating: Optional[float] = None
    website: Optional[str] = None


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def _to_workshop_item(
    w: Workshop,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: Optional[float] = None,
) -> Optional[dict]:
    item = WorkshopOut.model_validate(w).model_dump()
    has_coords = w.latitude is not None and w.longitude is not None
    if lat is not None and lng is not None and has_coords:
        item["distance_km"] = _haversine_km(lat, lng, w.latitude, w.longitude)
        if radius_km is not None and item["distance_km"] > radius_km:
            return None  # outside radius
        item["opnavi_map_url"] = OPNAVI_MAP_URL_TEMPLATE.format(
            lat=w.latitude, lng=w.longitude
        )
        item["opnavi_static_url"] = OPNAVI_STATIC_URL_TEMPLATE.format(
            lat=w.latitude, lng=w.longitude
        )
    else:
        item["distance_km"] = None
        item["opnavi_map_url"] = None
        item["opnavi_static_url"] = None
    return item


def _serialize(items: list[dict]) -> dict:
    items.sort(key=lambda i: (i["distance_km"] is None, i["distance_km"] or 0, -(i["rating"] or 0)))
    return {"data": items, "meta": {"total": len(items)}}


@router.get("/nearby")
def workshops_nearby(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(25.0, gt=0),
    specialty: Optional[str] = None,
    min_rating: float = Query(0.0, ge=0, le=5),
    db: Session = Depends(get_db),
) -> dict:
    """Workshops filtered by distance using _haversine_km, sorted by distance then rating."""
    stmt = select(Workshop).where(Workshop.rating >= min_rating)
    workshops = db.execute(stmt).scalars().all()

    if specialty:
        workshops = [
            w
            for w in workshops
            if specialty.lower() in [str(s).lower() for s in (w.specialties or [])]
        ]

    data = [
        item
        for item in (
            _to_workshop_item(w, lat, lng, radius_km) for w in workshops
        )
        if item is not None
    ]
    return _serialize(data)


@router.get("")
def list_workshops(
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: float = Query(25.0, gt=0),
    specialty: Optional[str] = None,
    min_rating: float = Query(0.0, ge=0, le=5),
    db: Session = Depends(get_db),
) -> dict:
    """Workshop list; sorted by distance when lat/lng given, else by rating."""
    stmt = select(Workshop).where(Workshop.rating >= min_rating)
    workshops = db.execute(stmt).scalars().all()

    # ponytail: specialties is JSON; filter in Python until a GIN index exists
    if specialty:
        workshops = [
            w
            for w in workshops
            if specialty.lower() in [str(s).lower() for s in (w.specialties or [])]
        ]

    data = [
        item
        for item in (
            _to_workshop_item(w, lat, lng, radius_km) for w in workshops
        )
        if item is not None
    ]
    return _serialize(data)


@router.get("/{workshop_id}", response_model=WorkshopOut)
def get_workshop(workshop_id: str, db: Session = Depends(get_db)) -> Workshop:
    """Workshop detail by id."""
    workshop = db.get(Workshop, workshop_id)
    if not workshop:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bengkel tidak ditemukan")
    return workshop
