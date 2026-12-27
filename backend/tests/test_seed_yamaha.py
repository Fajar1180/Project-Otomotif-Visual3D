"""Seed katalog Yamaha: idempotent + kategori cocok dengan part 3D di viewer."""
from __future__ import annotations

from models import SparePart, Vehicle
from seed.seed_yamaha import YAMAHA_PARTS, YAMAHA_VEHICLES, seed_yamaha

# PART_BY_CATEGORY di frontend/app/components/Vehicle3DViewer.tsx
VIEWER_CATEGORIES = {
    "Ban", "Jok", "Tangki", "Rangka", "Bodi", "Mesin", "CVT", "Knalpot", "Lampu", "Suspensi",
}


def test_seed_yamaha_idempotent(test_db):
    seed_yamaha(test_db)
    v_count = test_db.query(Vehicle).filter_by(brand="Yamaha").count()
    p_count = test_db.query(SparePart).count()
    seed_yamaha(test_db)

    assert v_count == len(YAMAHA_VEHICLES)
    assert p_count == len(YAMAHA_PARTS)
    assert test_db.query(Vehicle).filter_by(brand="Yamaha").count() == v_count
    assert test_db.query(SparePart).count() == p_count


def test_yamaha_categories_match_3d_viewer():
    assert {p[2] for p in YAMAHA_PARTS} <= VIEWER_CATEGORIES
    assert {v[3] for v in YAMAHA_VEHICLES} == {"MAXI", "Skutik Matic", "Sport", "Bebek"}
    assert len({p[1] for p in YAMAHA_PARTS}) == len(YAMAHA_PARTS)
