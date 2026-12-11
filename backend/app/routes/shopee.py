"""Shopee Affiliate API route.

Provides product search with caching, static fallback, and click tracking.
Rate-limited per IP (10 req/min) consistent with main.py pattern.
"""
from __future__ import annotations

import time

from fastapi import APIRouter, Body, Header, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional

from app.services.shopee import search_products, track_click
from app.auth import decode_access_token

router = APIRouter(prefix="/shopee", tags=["shopee"])


class ShopeeSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, description="Cari produk Shopee")
    limit: int = Field(10, ge=1, le=20, description="Jumlah maksimum hasil")


def _rate_limit_ip(request: Request, limit: int = 10, window: int = 60) -> None:
    """In-memory rate limit per IP (same pattern as main.py)."""
    ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    # Lightweight: store in app state dict
    hits = getattr(request.app, "_shopee_hits", {})
    start, count = hits.get(ip, (now, 0))
    if now - start >= window:
        start, count = now, 0
    count += 1
    hits[ip] = (start, count)
    request.app._shopee_hits = hits
    if count > limit:
        retry_after = max(1, int(window - (now - start)))
        raise JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={"error": "RATE_LIMITED", "message": "Terlalu banyak permintaan",
                     "retry_after": retry_after},
        )


@router.post("/search", response_model=dict, status_code=status.HTTP_200_OK)
async def search_shopee_products(
    request: Request,
    body: Optional[ShopeeSearchRequest] = Body(None),
    query: Optional[str] = Query(None, min_length=1, description="Cari produk Shopee"),
    limit: int = Query(10, ge=1, le=20, description="Jumlah maksimum hasil"),
    authorization: Optional[str] = Header(None, alias="Authorization"),
):
    """Cari produk Shopee melalui JSON body atau query parameter lama."""
    if authorization:
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token tidak valid")
        try:
            decode_access_token(token)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token tidak valid")

    search_query = body.query if body is not None else query
    search_limit = body.limit if body is not None else limit
    if not search_query:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Query pencarian wajib diisi")

    _rate_limit_ip(request, limit=10, window=60)
    items = search_products(query=search_query, limit=search_limit)
    _ = track_click(f"search:{search_query.lower()}:{search_limit}")

    return {
        "items": items,
        "click_tracking_id": f"shopee:search:{search_query.lower()}:{search_limit}",
    }