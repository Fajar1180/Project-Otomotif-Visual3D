"""Tes endpoint + layanan link pembelian via keyword (Issue #42).

Deterministik, tanpa API key, tidak menggunakan scraping.
"""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database import SessionLocal, Base, get_db, _engine
from seed.seed_auth import seed_auth
from models import (
    Base as MBase,
    Diagnosis,
    DiagnosisPartMap,
    PurchaseLinkClick,
    SparePart,
    User,
)

client = TestClient(app)


@pytest.fixture(autouse=True)
def _seed_auth_once():
    """Pastikan tabel users sudah ada dan admin ter-seed sebelum tes login."""
    Base.metadata.create_all(bind=_engine)
    db = SessionLocal(bind=_engine)
    try:
        seed_auth(db)
    finally:
        db.close()


def _session():
    db = SessionLocal(bind=_engine)
    return db


def _seed_part(db, name="Oli Mesin", keyword=None, price_min=50000, price_max=90000):
    part = SparePart(
        part_name=name,
        part_number=f"P-{name.replace(' ', '_')}-{abs(hash(name)) % 10000}",
        category="Minyak",
        brand="Toyota",
        price_min=price_min,
        price_max=price_max,
        search_keyword=keyword,
    )
    db.add(part)
    db.commit()
    return part


def test_extract_keywords_deterministic():
    from app.services.purchase_links import extract_keywords

    a = extract_keywords("ganti oli mesin Toyota Avanza 2018", "Toyota Avanza 2018")
    b = extract_keywords("ganti oli mesin Toyota Avanza 2018", "Toyota Avanza 2018")
    assert a == b
    assert "toyota" in a and "avanza" in a
    assert len(a) <= 5


def test_build_search_url_google_default():
    from app.services.purchase_links import build_search_url

    url = build_search_url("oli mesin avanza")
    assert url.startswith("https://www.google.com/search?q=")
    assert "oli+mesin+avanza" in url


def test_purchase_links_endpoint_for_diagnosis():
    db = _session()
    try:
        part = _seed_part(db, "Oli Mesin", keyword="oli mesin toyota", price_min=50000, price_max=90000)
        diag = Diagnosis(
            title="Ganti Oli",
            technical_explanation="ganti oli mesin rutin",
            severity_level="DIY_EASY",
            repair_steps=[],
        )
        db.add(diag)
        db.commit()
        db.add(DiagnosisPartMap(diagnosis_id=diag.id, part_id=part.id))
        db.commit()

        r = client.get("/api/v1/parts/purchase-links", params={"diagnosis_id": diag.id})
        assert r.status_code == 200, r.text
        data = r.json()
        assert len(data) == 1
        assert data[0]["keyword"] == "oli mesin toyota"
        assert data[0]["search_url"].startswith("https://www.google.com/search?q=")
        assert data[0]["price_min"] == 50000
        assert data[0]["price_max"] == 90000
    finally:
        db.close()


def test_click_and_summary():
    db = _session()
    try:
        part = _seed_part(db, "Kampas Rem", keyword="kampas rem avanza", price_min=200000)
        diag = Diagnosis(
            title="Rem Berisik",
            technical_explanation="kampas rem longgar",
            severity_level="WORKSHOP_REQUIRED",
            repair_steps=[],
        )
        db.add(diag)
        db.commit()
        db.add(DiagnosisPartMap(diagnosis_id=diag.id, part_id=part.id))
        db.commit()

        # record click
        r = client.post(
            "/api/v1/parts/purchase-links/click",
            json={
                "spare_part_id": part.id,
                "keyword": "kampas rem avanza",
                "platform": "google",
            },
        )
        assert r.status_code == 201, r.text
        click_id = r.json()["id"]

        # summary butuh admin: login sebagai admin dulu
        r_login = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@otomotif.ai", "password": "AdminOtomotif2026!"},
        )
        assert r_login.status_code == 200, r_login.text
        token = r_login.json()["access_token"]

        r2 = client.get(
            "/api/v1/parts/purchase-links/summary",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert r2.status_code == 200, r2.text
        found = [x for x in r2.json() if x["keyword"] == "kampas rem avanza"]
        assert found and found[0]["clicks"] >= 1

        # direct DB assertion
        row = db.query(PurchaseLinkClick).filter(PurchaseLinkClick.id == click_id).first()
        assert row is not None
        assert row.keyword == "kampas rem avanza"
    finally:
        db.close()
