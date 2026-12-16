"""Deterministic keyword-rules engine used when no KB match or no API key.

Maps common Indonesian/English symptom keywords to a severity, explanation,
repair steps and primary parts suggestion. All severity values come straight
from `models.SeverityLevel` — always one of DIY_EASY / DIY_HARD /
WORKSHOP_REQUIRED, never random.
"""

from __future__ import annotations

from typing import List

from models import SeverityLevel

_RULES: List[tuple[tuple[str, ...], dict]] = [
    # Brakes -> WORKSHOP_REQUIRED (safety-critical)
    (
        ("rem", "brake", "squeak", "berisik", "lunak", "blong"),
        {
            "title": "Kampas Rem Bocor atau Udara dalam Sistem Rem",
            "severity": SeverityLevel.WORKSHOP_REQUIRED,
            "confidence": 0.88,
            "explanation": "Rem berisik, pedal lunak, atau rem blong biasanya disebabkan kampas rem aus, cakram rem gores, atau udara masuk ke saluran rem.",
            "repair_steps": [
                {"step": 1, "description": "Jangan berkecepatan tinggi; gunakan mesin rem (engine brake) sementara"},
                {"step": 2, "description": "Bawa segera ke bengkel untuk cek kampas rem dan cakram rem"},
                {"step": 3, "description": "Ganti kampas rem dan lakukan bleed rem (buang udara dalam sistem rem)"},
            ],
            "parts": [("Brake Pad Set", "Brake System")],
        },
    ),
    # Overheat -> DIY_HARD
    (
        ("overheat", "panas", "radiator", "pendingin", "mati mendadak", "panas berlebih"),
        {
            "title": "Kebocoran Radiator atau Pompa Air Rusak",
            "severity": SeverityLevel.DIY_HARD,
            "confidence": 0.85,
            "explanation": "Overheating disebabkan kebocoran radiator, selang bocor, atau pompa air yang tidak berfungsi, mengakibatkan sirkulasi pendingin terhambat.",
            "repair_steps": [
                {"step": 1, "description": "Matikan mesin segera jika berpanas; jangan dipaksa berkendara"},
                {"step": 2, "description": "Isi radiator dengan pendingin (coolant) setelah mesin dingin"},
                {"step": 3, "description": "Periksa selang radiator dan pompa air; ganti jika bocor"},
            ],
            "parts": [("Engine Coolant", "Cooling System")],
        },
    ),
    # Knocking -> DIY_HARD
    (
        ("knock", "knocking", "detonasi", "berbunyi aneh", "bunyi keras", "mesin berbunyi"),
        {
            "title": "Carbon Buildup di Ruang Bakar",
            "severity": SeverityLevel.DIY_HARD,
            "confidence": 0.84,
            "explanation": "Knocking pada RPM tinggi biasanya disebabkan karbon menumpuk di ruang bakar atau kualitas bahan bakar rendah, mengakibatkan detonasi karena kompresi tidak sempurna.",
            "repair_steps": [
                {"step": 1, "description": "Gunakan bahan bakar oktan tinggi dan fuel system cleaner"},
                {"step": 2, "description": "Lakukan fuel system flush di bengkel untuk membersihkan injektor"},
                {"step": 3, "description": "Ganti fuel filter dan periksa buji (spark plug)"},
            ],
            "parts": [("Fuel System Cleaner", "Fuel Additives")],
        },
    ),
    # Oil consumption -> WORKSHOP_REQUIRED
    (
        ("oli", "oil consumption", "konsumsi oli", "asi", "aus", "gasket bocor", "bau gosong", "asap biru"),
        {
            "title": "Piston Ring Aus atau Gasket Bocor",
            "severity": SeverityLevel.WORKSHOP_REQUIRED,
            "confidence": 0.86,
            "explanation": "Konsumsi oli tinggi dan asap biru menunjukkan piston ring aus atau head gasket bocor; internal wear perlu pemeriksaan kompresi.",
            "repair_steps": [
                {"step": 1, "description": "Periksa level oli setiap hari dan isi jika menurun drastis"},
                {"step": 2, "description": "Bawa ke bengkel untuk compression test piston ring"},
                {"step": 3, "description": "Ganti piston ring atau overhaul mesin sesuai diagnosis bengkel"},
            ],
            "parts": [("Piston Ring Set", "Engine Internal")],
        },
    ),
    # Electrical -> DIY_EASY
    (
        ("aki", "battery", "akumulator", "sulit menyala", "lampu kabur", "starter lemah", "kondisi aki"),
        {
            "title": "Aki Lemah atau Alternator Rusak",
            "severity": SeverityLevel.DIY_EASY,
            "confidence": 0.87,
            "explanation": "Kondisi aki lemah, stasiunerasi melemah, atau alternator rusak mengakibatkan starter yang lemah dan listrik kendaraan tidak stabil.",
            "repair_steps": [
                {"step": 1, "description": "Coba charge aki atau jalankan kendaraan lain untuk jumpstart"},
                {"step": 2, "description": "Periksa klem aki apakah longgar atau tumpul; rapikan kontak"},
                {"step": 3, "description": "Ganti aki jika voltase di bawah 12.4V saat mesin mati"},
            ],
            "parts": [("Aki 45Ah", "Electrical")],
        },
    ),
]


def diagnosis_from_symptom(symptom_text: str) -> dict:
    """Return best-matching rule dict keyed by title/severity/confidence/etc."""
    text = symptom_text.lower()
    for keywords, entry in _RULES:
        if any(kw in text for kw in keywords):
            return entry

    # Default: treat unknown as workshop-required with low confidence
    return {
        "title": "Perlu pemeriksaan langsung di bengkel",
        "severity": SeverityLevel.WORKSHOP_REQUIRED,
        "confidence": 0.45,
        "explanation": "Gejala belum cukup spesifik untuk diagnosa otomatis; sarankan pemeriksaan fisik oleh mekanik.",
        "repair_steps": [
            {"step": 1, "description": "Catat gejala dengan detail (kapan, di mana, kondisi apa)"},
            {"step": 2, "description": "Bawa kendaraan ke bengkel terdekat untuk pemeriksaan langsung"},
        ],
        "parts": [],
    }
