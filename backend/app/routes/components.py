"""Spare part / component catalog routes for the 3D configurator."""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.database import get_db
from models import SparePart

router = APIRouter(prefix="/api/components", tags=["components"])


class ComponentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    category: str
    description: Optional[str] = None
    price: float
    in_stock: bool = True
    thumbnail: Optional[str] = None
    model_path: Optional[str] = None


@router.get("")
def list_components(
    category: Optional[str] = None,
    search: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    """Paginated spare part list with optional category/search filters."""
    stmt = select(SparePart)
    if category:
        stmt = stmt.where(SparePart.category == category)
    if search:
        like = f"%{search}%"
        stmt = stmt.where(SparePart.part_name.ilike(like))

    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
    rows = (
        db.execute(stmt.order_by(SparePart.category, SparePart.part_name).offset((page - 1) * limit).limit(limit))
        .scalars()
        .all()
    )
    return {
        "data": [
            ComponentOut.model_validate(
                {
                    "id": r.id,
                    "name": r.part_name,
                    "category": r.category,
                    "description": None,
                    "price": float(r.price_min or 0),
                    "in_stock": True,
                    "thumbnail": r.source_url,
                    "model_path": None,
                }
            ).model_dump()
            for r in rows
        ],
        "meta": {
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": (total + limit - 1) // limit,
        },
    }


@router.get("/{component_id}", response_model=ComponentOut)
def get_component(component_id: str, db: Session = Depends(get_db)) -> SparePart:
    """Component detail by id."""
    part = db.get(SparePart, component_id)
    if not part:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Komponen tidak ditemukan")
    return part
