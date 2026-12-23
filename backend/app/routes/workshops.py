"""Workshop directory routes."""
from __future__ import annotations

import math
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.opnavi_maps import OpnaviMapsService, OpnaviMapsError, get_opnavi_service
from models import Workshop
from config import settings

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


class OpnaviWorkshopOut(BaseModel):
    """Workshop from Opnavi Maps API with distance and navigation info."""
    id: str
    name: str
    address: str
    latitude: float
    longitude: float
    phone: Optional[str] = None
    rating: Optional[float] = None
    distance_km: float
    types: List[str] = []
    website: Optional[str] = None
    opnavi_id: str
    navigation_url: str  # Opnavi JS API navigation URL


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def _build_opnavi_navigation_url(dest_lat: float, dest_lng: float, origin_lat: float | None = None, origin_lng: float | None = None) -> str:
    """Build Opnavi JavaScript API navigation URL for turn-by-turn directions."""
    base = "https://map.opnavi.com/navigation"
    params = [f"destination={dest_lat},{dest_lng}"]
    if origin_lat is not None and origin_lng is not None:
        params.append(f"origin={origin_lat},{origin_lng}")
    params.append("mode=driving")
    return f"{base}?{'&'.join(params)}"


@router.get("/nearby")
def workshops_nearby(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(25.0, gt=0, le=50),
    specialty: Optional[str] = None,
    min_rating: float = Query(0.0, ge=0, le=5),
    db: Session = Depends(get_db),
) -> dict:
    """Workshops filtered by distance using _haversine_km, sorted by distance then rating."""
    stmt = select(Workshop).where(Workshop.rating >= min_rating)
    workshops = db.execute(stmt).scalars().all()

    if specialty:
        workshops = [
            w for w in workshops
            if specialty.lower() in [str(s).lower() for s in (w.specialties or [])]
        ]

    data = []
    for w in workshops:
        item = WorkshopOut.model_validate(w).model_dump()
        if w.latitude is not None and w.longitude is not None:
            item["distance_km"] = _haversine_km(lat, lng, w.latitude, w.longitude)
            if item["distance_km"] > radius_km:
                continue
            item["maps_url"] = f"https://maps.google.com/?q={w.latitude},{w.longitude}"
        else:
            item["distance_km"] = None
            item["maps_url"] = None
        data.append(item)

    data.sort(key=lambda i: (i["distance_km"] is None, i["distance_km"] or 0, -(i["rating"] or 0)))
    return {"data": data, "meta": {"total": len(data)}}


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
            w for w in workshops if specialty.lower() in [str(s).lower() for s in (w.specialties or [])]
        ]

    data = []
    for w in workshops:
        item = WorkshopOut.model_validate(w).model_dump()
        if lat is not None and lng is not None and w.latitude is not None and w.longitude is not None:
            item["distance_km"] = _haversine_km(lat, lng, w.latitude, w.longitude)
            if item["distance_km"] > radius_km:
                continue
            item["maps_url"] = f"https://maps.google.com/?q={w.latitude},{w.longitude}"
        else:
            item["distance_km"] = None
            item["maps_url"] = None
        data.append(item)

    data.sort(key=lambda i: (i["distance_km"] is None, i["distance_km"] or 0, -(i["rating"] or 0)))
    return {"data": data, "meta": {"total": len(data)}}


# --- Opnavi Maps Platform endpoints (Issue #43) ---

@router.get("/opnavi/nearby", response_model=List[OpnaviWorkshopOut])
async def opnavi_workshops_nearby(
    latitude: float = Query(..., alias="latitude", description="User latitude"),
    longitude: float = Query(..., alias="longitude", description="User longitude"),
    radius_km: float = Query(25.0, gt=0, le=50, description="Search radius in km (max 50)"),
    keyword: Optional[str] = Query(None, description="Search keyword (e.g., 'bengkel', 'workshop')"),
    min_rating: float = Query(0.0, ge=0, le=5, description="Minimum rating filter"),
) -> List[OpnaviWorkshopOut]:
    """Search for workshops near a location using Opnavi Maps Platform.

    Returns workshops within radius_km (default 25km) sorted by distance.
    Includes rating, specialties/types, contact info, and turn-by-turn navigation URL.
    """
    if not settings.OPNAVI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Opnavi Maps integration not configured. Set OPNAVI_API_KEY in .env to enable workshop search."
        )
    
    try:
        service = get_opnavi_service()
        
        if keyword:
            workshops = await service.search_workshops_by_keyword(
                keyword=keyword,
                lat=latitude,
                lng=longitude,
                radius_km=radius_km,
            )
        else:
            # Search for car repair and car dealer types
            workshops = await service.search_nearby_workshops(
                lat=latitude,
                lng=longitude,
                radius_km=radius_km,
                types="car_repair|car_dealer|car_wash|gas_station",
            )

        # Filter by minimum rating
        if min_rating > 0:
            workshops = [w for w in workshops if (w.get("rating") or 0) >= min_rating]

        # Build response with navigation URLs
        result = []
        for w in workshops:
            result.append(OpnaviWorkshopOut(
                id=w["opnavi_id"],
                name=w["name"],
                address=w["address"],
                latitude=w["latitude"],
                longitude=w["longitude"],
                phone=w.get("phone"),
                rating=w.get("rating"),
                distance_km=w["distance_km"],
                types=w.get("types", []),
                website=w.get("website"),
                opnavi_id=w["opnavi_id"],
                navigation_url=_build_opnavi_navigation_url(
                    w["latitude"], w["longitude"], latitude, longitude
                ),
            ))
        return result

    except OpnaviMapsError as e:
        raise HTTPException(status_code=502, detail=f"Opnavi Maps error: {e}")


@router.get("/opnavi/route")
async def opnavi_get_route(
    origin_lat: float = Query(..., description="Origin latitude"),
    origin_lng: float = Query(..., description="Origin longitude"),
    dest_lat: float = Query(..., description="Destination latitude"),
    dest_lng: float = Query(..., description="Destination longitude"),
    strategy: int = Query(0, ge=0, le=5, description="Routing strategy (0=speed, 1=cost, etc.)"),
) -> dict:
    """Get turn-by-turn driving directions from origin to destination.

    Returns route with steps, distance, duration, polyline, and toll info.
    """
    if not settings.OPNAVI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Opnavi Maps integration not configured. Set OPNAVI_API_KEY in .env to enable routing."
        )
    
    try:
        service = get_opnavi_service()
        route = await service.get_driving_route(
            origin_lat=origin_lat,
            origin_lng=origin_lng,
            dest_lat=dest_lat,
            dest_lng=dest_lng,
            strategy=strategy,
        )
        return route
    except OpnaviMapsError as e:
        raise HTTPException(status_code=502, detail=f"Opnavi Maps routing error: {e}")


@router.get("/opnavi/geocode")
async def opnavi_geocode(
    address: str = Query(..., description="Address to geocode"),
) -> dict:
    """Convert address to coordinates using Opnavi Maps."""
    if not settings.OPNAVI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Opnavi Maps integration not configured. Set OPNAVI_API_KEY in .env to enable geocoding."
        )
    
    try:
        service = get_opnavi_service()
        result = await service.geocode(address)
        return result
    except OpnaviMapsError as e:
        raise HTTPException(status_code=502, detail=f"Opnavi Maps geocoding error: {e}")


@router.get("/opnavi/reverse-geocode")
async def opnavi_reverse_geocode(
    latitude: float = Query(..., alias="latitude", description="Latitude"),
    longitude: float = Query(..., alias="longitude", description="Longitude"),
) -> dict:
    """Convert coordinates to address using Opnavi Maps."""
    if not settings.OPNAVI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Opnavi Maps integration not configured. Set OPNAVI_API_KEY in .env to enable reverse geocoding."
        )
    
    try:
        service = get_opnavi_service()
        result = await service.reverse_geocode(latitude, longitude)
        return result
    except OpnaviMapsError as e:
        raise HTTPException(status_code=502, detail=f"Opnavi Maps reverse geocoding error: {e}")


@router.get("/opnavi/{place_id}", response_model=OpnaviWorkshopOut)
async def opnavi_workshop_detail(
    place_id: str,
    latitude: float = Query(..., alias="latitude", description="User latitude for navigation"),
    longitude: float = Query(..., alias="longitude", description="User longitude for navigation"),
) -> OpnaviWorkshopOut:
    """Get detailed workshop info from Opnavi Maps by place ID.

    Includes business hours, photos, and turn-by-turn navigation URL.
    """
    if not settings.OPNAVI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Opnavi Maps integration not configured. Set OPNAVI_API_KEY in .env to enable workshop search."
        )
    
    try:
        service = get_opnavi_service()
        w = await service.get_place_details(place_id)

        return OpnaviWorkshopOut(
            id=w["opnavi_id"],
            name=w["name"],
            address=w["address"],
            latitude=w["latitude"],
            longitude=w["longitude"],
            phone=w.get("phone"),
            rating=w.get("rating"),
            distance_km=_haversine_km(latitude, longitude, w["latitude"], w["longitude"]),
            types=w.get("types", []),
            website=w.get("website"),
            opnavi_id=w["opnavi_id"],
            navigation_url=_build_opnavi_navigation_url(
                w["latitude"], w["longitude"], latitude, longitude
            ),
        )
    except OpnaviMapsError as e:
        if "not found" in str(e).lower():
            raise HTTPException(status_code=404, detail=f"Bengkel tidak ditemukan: {place_id}")
        raise HTTPException(status_code=502, detail=f"Opnavi Maps error: {e}")


@router.get("/{workshop_id}", response_model=WorkshopOut)
def get_workshop(workshop_id: str, db: Session = Depends(get_db)) -> Workshop:
    """Workshop detail by id."""
    workshop = db.get(Workshop, workshop_id)
    if not workshop:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bengkel tidak ditemukan")
    return workshop