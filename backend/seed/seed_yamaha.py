"""Seed line-up motor Yamaha + spare part aslinya (idempotent).

Dijalankan saat startup (app/main.py) supaya katalog konfigurator tidak kosong.
"""

from __future__ import annotations

from models import SparePart, Vehicle

# Model Yamaha Indonesia — kategori = jenis motor (Skutik Matic / MAXI / Sport / Bebek)
YAMAHA_VEHICLES = [
    ("NMAX 155", 2020, 2026, "MAXI"),
    ("Aerox 155", 2021, 2026, "MAXI"),
    ("XMAX 250", 2018, 2026, "MAXI"),
    ("Mio M3 125", 2015, 2026, "Skutik Matic"),
    ("R15", 2017, 2026, "Sport"),
    ("R25", 2015, 2026, "Sport"),
    ("Vixion", 2012, 2026, "Sport"),
    ("Jupiter Z1 115", 2014, 2026, "Bebek"),
    ("Vega Force 115", 2016, 2026, "Bebek"),
]

# (part_name, part_number, category, price_min, price_max, search_keyword)
# Kategori cocok dengan PART_BY_CATEGORY di frontend/app/components/Vehicle3DViewer.tsx
YAMAHA_PARTS = [
    # Ban
    ("Ban Depan NMAX 155 90/80-14", "YGP-BAN-NMAX-F", "Ban", 210000, 320000, "ban depan yamaha nmax 155 90/80-14"),
    ("Ban Belakang NMAX 155 120/70-14", "YGP-BAN-NMAX-R", "Ban", 280000, 420000, "ban belakang yamaha nmax 155 120/70-14"),
    ("Ban Depan Aerox 155 110/80-14", "YGP-BAN-AEROX-F", "Ban", 250000, 380000, "ban depan yamaha aerox 155 110/80-14"),
    ("Ban Belakang Aerox 155 140/70-14", "YGP-BAN-AEROX-R", "Ban", 320000, 480000, "ban belakang yamaha aerox 155 140/70-14"),
    ("Ban Depan XMAX 250 120/70-15", "YGP-BAN-XMAX-F", "Ban", 380000, 550000, "ban depan yamaha xmax 250 120/70-15"),
    ("Ban Belakang XMAX 250 140/70-14", "YGP-BAN-XMAX-R", "Ban", 420000, 620000, "ban belakang yamaha xmax 250 140/70-14"),
    ("Ban Depan Mio M3 125 80/80-14", "YGP-BAN-MIO-F", "Ban", 160000, 240000, "ban depan yamaha mio m3 125 80/80-14"),
    ("Ban Belakang Mio M3 125 90/80-14", "YGP-BAN-MIO-R", "Ban", 180000, 270000, "ban belakang yamaha mio m3 125 90/80-14"),
    ("Ban Depan R15 100/80-17", "YGP-BAN-R15-F", "Ban", 290000, 430000, "ban depan yamaha r15 100/80-17"),
    ("Ban Belakang R15 140/70-17", "YGP-BAN-R15-R", "Ban", 350000, 520000, "ban belakang yamaha r15 140/70-17"),
    ("Ban Depan R25 110/70-17", "YGP-BAN-R25-F", "Ban", 330000, 480000, "ban depan yamaha r25 110/70-17"),
    ("Ban Belakang R25 140/70-17", "YGP-BAN-R25-R", "Ban", 390000, 560000, "ban belakang yamaha r25 140/70-17"),
    ("Ban Depan Vixion 90/80-17", "YGP-BAN-VIXION-F", "Ban", 230000, 340000, "ban depan yamaha vixion 90/80-17"),
    ("Ban Belakang Vixion 120/70-17", "YGP-BAN-VIXION-R", "Ban", 270000, 400000, "ban belakang yamaha vixion 120/70-17"),
    ("Ban Depan Jupiter Z1 70/90-17", "YGP-BAN-JUPITER-F", "Ban", 150000, 230000, "ban depan yamaha jupiter z1 70/90-17"),
    ("Ban Belakang Jupiter Z1 80/90-17", "YGP-BAN-JUPITER-R", "Ban", 170000, 250000, "ban belakang yamaha jupiter z1 80/90-17"),
    ("Ban Depan Vega Force 70/90-17", "YGP-BAN-VEGA-F", "Ban", 150000, 230000, "ban depan yamaha vega force 70/90-17"),
    ("Ban Belakang Vega Force 80/90-17", "YGP-BAN-VEGA-R", "Ban", 170000, 250000, "ban belakang yamaha vega force 80/90-17"),
    # Jok
    ("Jok Original Yamaha NMAX 155", "YGP-JOK-NMAX", "Jok", 280000, 450000, "jok yamaha nmax 155 original"),
    ("Jok Original Yamaha Aerox 155", "YGP-JOK-AEROX", "Jok", 260000, 420000, "jok yamaha aerox 155 original"),
    ("Jok Original Yamaha XMAX 250", "YGP-JOK-XMAX", "Jok", 450000, 700000, "jok yamaha xmax 250 original"),
    ("Jok Original Yamaha Mio M3 125", "YGP-JOK-MIO", "Jok", 140000, 230000, "jok yamaha mio m3 125 original"),
    ("Jok Original Yamaha R15", "YGP-JOK-R15", "Jok", 240000, 380000, "jok yamaha r15 original"),
    ("Jok Original Yamaha Vixion", "YGP-JOK-VIXION", "Jok", 190000, 300000, "jok yamaha vixion original"),
    # Tangki
    ("Tangki Bensin Yamaha NMAX 155", "YGP-TANGKI-NMAX", "Tangki", 650000, 950000, "tangki bensin yamaha nmax 155"),
    ("Tangki Bensin Yamaha Aerox 155", "YGP-TANGKI-AEROX", "Tangki", 620000, 900000, "tangki bensin yamaha aerox 155"),
    ("Tangki Bensin Yamaha Mio M3 125", "YGP-TANGKI-MIO", "Tangki", 420000, 620000, "tangki bensin yamaha mio m3 125"),
    ("Tangki Bensin Yamaha Jupiter Z1", "YGP-TANGKI-JUPITER", "Tangki", 320000, 480000, "tangki bensin yamaha jupiter z1"),
    ("Tangki Bensin Yamaha Vega Force", "YGP-TANGKI-VEGA", "Tangki", 300000, 450000, "tangki bensin yamaha vega force"),
    # Rangka
    ("Rangka Utama Yamaha NMAX 155", "YGP-RANGKA-NMAX", "Rangka", 1400000, 2100000, "rangka yamaha nmax 155"),
    ("Rangka Utama Yamaha Aerox 155", "YGP-RANGKA-AEROX", "Rangka", 1350000, 2000000, "rangka yamaha aerox 155"),
    ("Rangka Utama Yamaha Mio M3 125", "YGP-RANGKA-MIO", "Rangka", 900000, 1400000, "rangka yamaha mio m3 125"),
    ("Rangka Utama Yamaha R15", "YGP-RANGKA-R15", "Rangka", 2200000, 3200000, "rangka yamaha r15"),
    # Bodi
    ("Fairing Depan Yamaha NMAX 155", "YGP-BODI-NMAX-F", "Bodi", 480000, 720000, "fairing bodi depan yamaha nmax 155"),
    ("Fairing Samping Yamaha Aerox 155", "YGP-BODI-AEROX-S", "Bodi", 450000, 680000, "fairing bodi samping yamaha aerox 155"),
    ("Fairing Depan Yamaha R15", "YGP-BODI-R15-F", "Bodi", 850000, 1300000, "fairing bodi depan yamaha r15"),
    ("Bodi Depan Yamaha Mio M3 125", "YGP-BODI-MIO-F", "Bodi", 280000, 420000, "bodi depan yamaha mio m3 125"),
    ("Bodi Depan Yamaha Jupiter Z1", "YGP-BODI-JUPITER-F", "Bodi", 250000, 380000, "bodi depan yamaha jupiter z1"),
    # Mesin
    ("Piston Kit Yamaha NMAX 155", "YGP-MESIN-PISTON-NMAX", "Mesin", 320000, 480000, "piston kit yamaha nmax 155"),
    ("Piston Kit Yamaha Aerox 155", "YGP-MESIN-PISTON-AEROX", "Mesin", 310000, 470000, "piston kit yamaha aerox 155"),
    ("Piston Kit Yamaha Mio M3 125", "YGP-MESIN-PISTON-MIO", "Mesin", 180000, 280000, "piston kit yamaha mio m3 125"),
    ("Piston Kit Yamaha R15", "YGP-MESIN-PISTON-R15", "Mesin", 380000, 560000, "piston kit yamaha r15"),
    ("Paking Head Yamaha Jupiter Z1", "YGP-MESIN-PAKING-JUPITER", "Mesin", 45000, 75000, "paking head yamaha jupiter z1"),
    ("Oli Mesin Yamalube Matic 0.8L", "YGP-MESIN-OLI-MATIC", "Mesin", 45000, 65000, "oli mesin yamalube matic 0.8l"),
    # CVT
    ("V-Belt Yamaha NMAX 155", "YGP-CVT-VBELT-NMAX", "CVT", 110000, 170000, "v-belt yamaha nmax 155"),
    ("Roller CVT Yamaha NMAX 155", "YGP-CVT-ROLLER-NMAX", "CVT", 85000, 130000, "roller cvt yamaha nmax 155"),
    ("V-Belt Yamaha Aerox 155", "YGP-CVT-VBELT-AEROX", "CVT", 105000, 165000, "v-belt yamaha aerox 155"),
    ("Roller CVT Yamaha Aerox 155", "YGP-CVT-ROLLER-AEROX", "CVT", 85000, 130000, "roller cvt yamaha aerox 155"),
    ("V-Belt Yamaha XMAX 250", "YGP-CVT-VBELT-XMAX", "CVT", 180000, 270000, "v-belt yamaha xmax 250"),
    ("Kampas Ganda Yamaha Mio M3 125", "YGP-CVT-KAMPAS-MIO", "CVT", 95000, 145000, "kampas ganda yamaha mio m3 125"),
    # Knalpot
    ("Knalpot Standar Yamaha NMAX 155", "YGP-KNALPOT-NMAX", "Knalpot", 750000, 1100000, "knalpot standar yamaha nmax 155"),
    ("Knalpot Standar Yamaha Aerox 155", "YGP-KNALPOT-AEROX", "Knalpot", 720000, 1050000, "knalpot standar yamaha aerox 155"),
    ("Knalpot Standar Yamaha R15", "YGP-KNALPOT-R15", "Knalpot", 1200000, 1800000, "knalpot standar yamaha r15"),
    ("Knalpot Standar Yamaha Vixion", "YGP-KNALPOT-VIXION", "Knalpot", 650000, 980000, "knalpot standar yamaha vixion"),
    # Lampu
    ("Lampu Depan Yamaha NMAX 155", "YGP-LAMPU-NMAX", "Lampu", 480000, 720000, "lampu depan yamaha nmax 155"),
    ("Lampu Depan Yamaha Aerox 155", "YGP-LAMPU-AEROX", "Lampu", 460000, 700000, "lampu depan yamaha aerox 155"),
    ("Lampu Depan Yamaha Mio M3 125", "YGP-LAMPU-MIO", "Lampu", 220000, 340000, "lampu depan yamaha mio m3 125"),
    ("Lampu Depan Yamaha Jupiter Z1", "YGP-LAMPU-JUPITER", "Lampu", 190000, 290000, "lampu depan yamaha jupiter z1"),
    ("Lampu Depan Yamaha Vega Force", "YGP-LAMPU-VEGA", "Lampu", 180000, 280000, "lampu depan yamaha vega force"),
    # Suspensi
    ("Shock Depan Yamaha NMAX 155", "YGP-SUSP-F-NMAX", "Suspensi", 450000, 680000, "shock depan yamaha nmax 155"),
    ("Shock Belakang Yamaha NMAX 155", "YGP-SUSP-R-NMAX", "Suspensi", 350000, 520000, "shock belakang yamaha nmax 155"),
    ("Shock Belakang Yamaha Aerox 155", "YGP-SUSP-R-AEROX", "Suspensi", 340000, 500000, "shock belakang yamaha aerox 155"),
    ("Shock Depan Yamaha R15", "YGP-SUSP-F-R15", "Suspensi", 650000, 980000, "shock depan yamaha r15"),
    ("Shock Belakang Yamaha Mio M3 125", "YGP-SUSP-R-MIO", "Suspensi", 180000, 270000, "shock belakang yamaha mio m3 125"),
    ("Shock Belakang Yamaha Jupiter Z1", "YGP-SUSP-R-JUPITER", "Suspensi", 170000, 260000, "shock belakang yamaha jupiter z1"),
]


def seed_yamaha(db) -> None:
    """Populate katalog motor Yamaha + spare part (no-op kalau sudah ada)."""
    for model, year_start, year_end, category in YAMAHA_VEHICLES:
        exists = (
            db.query(Vehicle)
            .filter_by(brand="Yamaha", model=model, year_start=year_start)
            .first()
        )
        if not exists:
            db.add(
                Vehicle(
                    brand="Yamaha",
                    model=model,
                    year_start=year_start,
                    year_end=year_end,
                    category=category,
                )
            )

    for name, number, category, pmin, pmax, keyword in YAMAHA_PARTS:
        if db.query(SparePart).filter_by(part_number=number).first():
            continue
        db.add(
            SparePart(
                part_name=name,
                part_number=number,
                category=category,
                brand="Yamaha",
                price_min=float(pmin),
                price_max=float(pmax),
                search_keyword=keyword,
            )
        )

    db.commit()
