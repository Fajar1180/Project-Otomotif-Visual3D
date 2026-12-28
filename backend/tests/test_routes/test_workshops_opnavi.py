"""TDD RED tests for Issue #43: Opnavi Maps Platform integration on Workshop Finder.

Tests written BEFORE implementation per TDD discipline.
Each test must fail first because the feature is missing.
"""
from __future__ import annotations

from typing import Any, Dict

import pytest
from httpx import ASGITransport, AsyncClient

from app.database import SessionLocal
from app.main import app


def _seed_workshops() -> None:
    db = SessionLocal()
    try:
        db.execute(text("DELETE FROM workshops WHERE id IN ('ws-opn-1', 'ws-opn-2')"))
        db.execute(
            text(
                "INSERT INTO workshops (id, name, address, latitude, longitude, phone, specialties, rating) "
                "VALUES "
                "('ws-opn-1', 'Bengkel Opnavi 1', 'Jl. Sudirman', -6.2, 106.8, '021', '[\"matic\"]', 4.5), "
                "('ws-opn-2', 'Bengkel Opnavi 2', 'Jl. Thamrin', -6.17, 106.82, '021', '[\"listrik\"]', 4.0)"
            )
        )
        db.commit()
    finally:
        db.close()


def text(sql: str):  # noqa: D401 - tiny local helper reused across tests
    from sqlalchemy import text as _text

    return _text(sql)


@pytest.mark.asyncio
async def test_workshops_nearby_returns_opnavi_map_url(test_db_async) -> None:
    """Workshop nearby response must include Opnavi map URL, not Google Maps."""
    _seed_workshops()
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        r = await client.get(
            "/api/v1/workshops/nearby",
            params={"lat": -6.2, "lng": 106.8, "radius_km": 25},
        )
        assert r.status_code == 200, r.text
        data = r.json()["data"]
        assert len(data) >= 1
        for w in data:
            assert "opnavi_map_url" in w, w  # <-- RED: key does not exist yet
            assert w["opnavi_map_url"] is not None
            assert "opnavi" in w["opnavi_map_url"]
            # Old placeholder must be gone
            assert not w.get("maps_url", "").startswith("https://maps.google.com/")


@pytest.mark.asyncio
async def test_workshops_nearby_invalid_coordinates_returns_422(test_db_async) -> None:
    """lat/lng outside valid range must return 422."""
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        r = await client.get(
            "/api/v1/workshops/nearby",
            params={"lat": 999, "lng": 106.8},
        )
        assert r.status_code == 422, r.text


@pytest.mark.asyncio
async def test_workshops_nearby_missing_coordinates_returns_422(test_db_async) -> None:
    """Missing lat/lng must return 422 (Query(...))."""
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        r = await client.get(
            "/api/v1/workshops/nearby",
            params={},
        )
        assert r.status_code == 422, r.text


@pytest.mark.asyncio
async def test_workshops_nearby_radius_filters(test_db_async) -> None:
    """radius_km must exclude workshops outside radius."""
    _seed_workshops()
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        # Workshops at Jakarta (-6.2, 106.8); query from Bali (-8.7, 115.2) ~1150km away -> radius 25 returns none
        r = await client.get(
            "/api/v1/workshops/nearby",
            params={"lat": -8.7, "lng": 115.2, "radius_km": 25},
        )
        assert r.status_code == 200, r.text
        assert r.json()["meta"]["total"] == 0

        # Same radius but at workshop location -> at least 1 result
        r = await client.get(
            "/api/v1/workshops/nearby",
            params={"lat": -6.2, "lng": 106.8, "radius_km": 25},
        )
        assert r.status_code == 200, r.text
        assert r.json()["meta"]["total"] >= 1
