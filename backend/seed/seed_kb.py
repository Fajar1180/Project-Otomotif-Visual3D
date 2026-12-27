"""Idempotent seed for the diagnosis knowledge base (symptoms <-> diagnoses <-> parts).

Runs once per test session; no-op when KB already populated so existing test
seeding is unaffected.
"""

import uuid

from app.database import SessionLocal
from models import (
    Diagnosis,
    DiagnosisPartMap,
    SparePart,
    Symptom,
    SymptomDiagnosisMap,
    Workshop,
)

ENTRIES = [
    {
        "symptom_code": "KB_KNOCK_01",
        "symptom_desc": "Mesin berbunyi knocking saat percepatan dan RPM tinggi",
        "category": "Engine",
        "diagnosis_title": "Carbon Buildup di Ruang Bakar",
        "explanation": "Gejala knocking pada RPM tinggi biasanya disebabkan karbon menumpuk di ruang bakar atau kualitas bahan bakar rendah, mengakibatkan detonasi varena kompresi tidak sempurna.",
        "severity_level": "DIY_HARD",
        "repair_steps": [
            {"step": 1, "description": "Gunakan bahan bakar oktan tinggi (Premium/Pertalite) dan fuel system cleaner"},
            {"step": 2, "description": "Lakukan fuel system flush di bengkel untuk membersihkan injektor"},
            {"step": 3, "description": "Ganti fuel filter dan periksa buji (spark plug) jika bunyi masih ada"},
        ],
        "parts": [
            ("Fuel System Cleaner", "Fuel Additives", "FSC-001", "Pembersihan sistem bahan bakar", True),
        ],
    },
    {
        "symptom_code": "KB_OIL_CONS_01",
        "symptom_desc": "Konsumsi oli tinggi, bau gosong, mesin kehilangan tenaga",
        "category": "Engine",
        "diagnosis_title": "Piston Ring Aus atau Gasket Bocor",
        "explanation": "Konsumsi oli yang tinggi dan asap berwarna biru menunjukkan piston ring aus atau head gasket bocor; internal wear perlu pemeriksaan kompresi.",
        "severity_level": "WORKSHOP_REQUIRED",
        "repair_steps": [
            {"step": 1, "description": "Periksa level oli setiap hari dan isi jika menurun drastis"},
            {"step": 2, "description": "Bawa ke bengkel untuk compression test piston ring"},
            {"step": 3, "description": "Ganti piston ring atau overhaul mesin sesuai hasil diagnosis bengkel"},
        ],
        "parts": [
            ("Piston Ring Set", "Engine Internal", "PRS-002", "Ring piston pengganti untuk overhaul", True),
        ],
    },
    {
        "symptom_code": "KB_BRAKE_01",
        "symptom_desc": "Rem berisik, pedal rem terasa lunak, rem blong",
        "category": "Brake",
        "diagnosis_title": "Kampas Rem Bocor atau Udara dalam Sistem Rem",
        "explanation": "Rem yang berisik atau pedal lunak biasanya disebabkan kampas rem aus, cakram rem gores, atau udara masuk ke dalam saluran rem (air in brake line).",
        "severity_level": "WORKSHOP_REQUIRED",
        "repair_steps": [
            {"step": 1, "description": "Jangan berkecepatan tinggi; gunakan mesin rem (engine brake) sementara"},
            {"step": 2, "description": "Bawa segera ke bengkel untuk cek kampas rem dan cakram rem"},
            {"step": 3, "description": "Ganti kampas rem dan lakukan bleed rem (buang udara dalam sistem rem)"},
        ],
        "parts": [
            ("Brake Pad Set", "Brake System", "BPS-003", "Kampas rem depan dan belakang", True),
        ],
    },
    {
        "symptom_code": "KB_OVERHEAT_01",
        "symptom_desc": "Suhu mesin naik cepat, pendinginan tidak optimal",
        "category": "Cooling",
        "diagnosis_title": "Kebocoran Radiator atau Pompa Air Rusak",
        "explanation": "Overheating disebabkan kebocoran radiator, selang bocor, atau pompa air yang tidak berfungsi, mengakibatkan sirkulasi pendingin terhambat.",
        "severity_level": "DIY_HARD",
        "repair_steps": [
            {"step": 1, "description": "Matikan mesin segera jika berpanas jangan dipaksa berkendara"},
            {"step": 2, "description": "Isi radiator dengan pendingin (coolant) setelah mesin dingin"},
            {"step": 3, "description": "Periksa selang radiator dan pompa air; ganti jika bocor"},
        ],
        "parts": [
            ("Engine Coolant", "Cooling System", "EC-004", "Cair pendingin mesin 1 liter", False),
        ],
    },
    {
        "symptom_code": "KB_ELEC_01",
        "symptom_desc": "Aki lemah, mesin sulit menyala, lampu kabur",
        "category": "Electrical",
        "diagnosis_title": "Aki Lemah atau Alternator Rusak",
        "explanation": "Kondisi aki lemah, stasiunerasi melemah, atau alternator rusak mengakibatkan starter yang lemah dan listrik kendaraan tidak stabil.",
        "severity_level": "DIY_EASY",
        "repair_steps": [
            {"step": 1, "description": "Coba charge aki atau jalankan kendaraan lain untuk jumpstart"},
            {"step": 2, "description": "Periksa klem aki apakah longgar atau tumpul; rapikan kontak"},
            {"step": 3, "description": "Ganti aki jika voltase di bawah 12.4V saat mesin mati"},
        ],
        "parts": [
            ("Aki 45Ah", "Electrical", "AKI-005", "Accu kendaraan 45 amper", True),
        ],
    },
]

WORKSHOPS = [
    {
        "name": "Bengkel Jaya Motor",
        "address": "Jl. Merdeka No. 123, Jakarta Selatan",
        "latitude": -6.2548,
        "longitude": 106.7889,
        "phone": "021-1234567",
        "specialties": ["General Maintenance", "Electrical", "Engine"],
        "rating": 4.8,
    },
    {
        "name": "Servis Motor Yamaha Terpercaya",
        "address": "Jl. Sudirman No. 456, Bandung",
        "latitude": -6.9147,
        "longitude": 107.6051,
        "phone": "022-9876543",
        "specialties": ["Brake Service", "Suspension", "Transmission"],
        "rating": 4.6,
    },
]


def seed_kb(db) -> None:
    """Insert KB entries if tables are empty (idempotent)."""
    symptom_count = db.query(Symptom).count()
    if symptom_count > 0:
        return  # already seeded

    for entry in ENTRIES:
        symptom = Symptom(
            id=str(uuid.uuid4()),
            symptom_code=entry["symptom_code"],
            description=entry["symptom_desc"],
            category=entry["category"],
        )
        db.add(symptom)
        db.flush()

        diagnosis = Diagnosis(
            id=str(uuid.uuid4()),
            title=entry["diagnosis_title"],
            technical_explanation=entry["explanation"],
            severity_level=entry["severity_level"],
            repair_steps=entry["repair_steps"],
        )
        db.add(diagnosis)
        db.flush()

        db.add(
            SymptomDiagnosisMap(
                symptom_id=symptom.id,
                diagnosis_id=diagnosis.id,
                confidence_weight=0.9,
            )
        )

        for part_name, category, part_number, part_desc, is_primary in entry["parts"]:
            part = db.query(SparePart).filter_by(part_number=part_number).first()
            if not part:
                part = SparePart(
                    id=str(uuid.uuid4()),
                    part_name=part_name,
                    part_number=part_number,
                    category=category,
                    price_min=0,
                    price_max=0,
                    default_shopee_url=f"https://shopee.co.id/{part_number.lower()}",
                )
                db.add(part)
                db.flush()
            db.add(
                DiagnosisPartMap(
                    diagnosis_id=diagnosis.id,
                    part_id=part.id,
                    is_primary=is_primary,
                )
            )

    for w in WORKSHOPS:
        existing = db.query(Workshop).filter_by(name=w["name"]).first()
        if existing:
            continue
        db.add(
            Workshop(
                id=str(uuid.uuid4()),
                name=w["name"],
                address=w["address"],
                latitude=w["latitude"],
                longitude=w["longitude"],
                phone=w["phone"],
                specialties=w["specialties"],
                rating=w["rating"],
            )
        )

    db.commit()


def run() -> None:
    db = SessionLocal()
    try:
        seed_kb(db)
        print("KB seeded")
    finally:
        db.close()


if __name__ == "__main__":
    run()
