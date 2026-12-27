"""Seed demo workshop directory (dev data; in-memory SQLite loses it on restart)."""
from __future__ import annotations

from models import Workshop

WORKSHOPS = [
    {
        "name": "Bengkel Jaya Motor",
        "address": "Jl. Merdeka No. 123, Jakarta Selatan",
        "latitude": -6.2548,
        "longitude": 106.7889,
        "phone": "021-1234567",
        "specialties": ["General Maintenance", "Electrical", "Engine"],
        "rating": 4.8,
        "review_count": 156,
        "website": "https://bengkeljaya.example.com",
    },
    {
        "name": "Servis Motor Yamaha Terpercaya",
        "address": "Jl. Sudirman No. 456, Bandung",
        "latitude": -6.9147,
        "longitude": 107.6051,
        "phone": "022-9876543",
        "specialties": ["Brake Service", "Suspension", "Transmission"],
        "rating": 4.6,
        "review_count": 89,
        "website": "https://servis-terpercaya.example.com",
    },
]


def seed_workshops(db) -> None:
    """Create demo workshops if the directory is empty (idempotent)."""
    if db.query(Workshop).count() > 0:
        return
    db.add_all(Workshop(**w) for w in WORKSHOPS)
    db.commit()
