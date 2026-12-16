"""Layanan link pembelian via pencarian keyword (gratis, tanpa API key).

Diekstrak dari integrasi Shopee lama: untuk setiap spare part dihasilkan
kata kunci pencarian dan URL pencarian (default Google). Estimasi harga &
ketersediaan hanya berasal dari data DB, tidak difabrikasi scraping.
"""
from __future__ import annotations

from typing import Any
from urllib.parse import urlencode

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from config import settings
from models import DiagnosisPartMap, PurchaseLinkClick, SparePart


def extract_keywords(diagnosis_text: str, vehicle_context: str = "") -> list[str]:
    """Ekstrak kata kunci pencarian dari teks diagnosis (deterministik).

    Mengambil kata kunci dari konteks kendaraan (brand/model) dan teks
    diagnosis. Hasil konsisten untuk input yang sama (tanpa LLM/API eksternal).
    """
    stopwords = {
        "yang", "dan", "atau", "dengan", "di", "ke", "dari", "pada", "untuk",
        "adalah", "ini", "itu", "saat", "seperti", "dapat", "jika",
        "kemungkinan", "terjadi", "tersebut", "bisa", "harus",
    }
    tokens: list[str] = []
    for part in [vehicle_context, diagnosis_text]:
        for raw in part.split():
            word = raw.strip(".,;:!?\"'()[]{}").lower()
            if len(word) >= 3 and word not in stopwords:
                tokens.append(word)
    seen: set[str] = set()
    uniq: list[str] = []
    for t in tokens:
        if t not in seen:
            seen.add(t)
            uniq.append(t)
    return uniq[:5]


def build_search_url(keyword: str, platform: str = "google") -> str:
    """Buat URL pencarian default Google (atau platform gratis lain)."""
    q = urlencode({"q": keyword})
    if platform == "bing":
        return f"https://www.bing.com/search?q={q}"
    if platform == "duckduckgo":
        return f"https://duckduckgo.com/?q={q}"
    return f"https://www.google.com/search?q={q}"


def purchase_links_for_parts(
    db: Session,
    diagnosis_id: str | None = None,
    part_ids: list[str] | None = None,
    keywords: list[str] | None = None,
    platform: str = "google",
) -> list[dict[str, Any]]:
    """Hasilkan daftar link pembelian per spare part/keyword.

    - diagnosis_id: ambil spare parts yang terhubung diagnosis via DiagnosisPartMap
    - part_ids: daftar id spare part secara eksplisit
    - keywords: kata kunci langsung (bukan dari DB)
    Estimasi price_min/price_max hanya dari kolom DB spare_parts.
    """
    results: list[dict[str, Any]] = []

    if diagnosis_id:
        parts = (
            db.execute(
                select(SparePart)
                .join(DiagnosisPartMap, DiagnosisPartMap.part_id == SparePart.id)
                .where(DiagnosisPartMap.diagnosis_id == diagnosis_id)
            )
            .scalars()
            .all()
        )
        for part in parts:
            kw = part.search_keyword or part.part_name
            results.append(
                {
                    "spare_part_id": part.id,
                    "part_name": part.part_name,
                    "keyword": kw,
                    "search_url": build_search_url(kw, platform),
                    "platform": platform,
                    "price_min": part.price_min,
                    "price_max": part.price_max,
                    "availability": (
                        "tersedia" if (part.price_min or part.price_max) else "tidak diketahui"
                    ),
                }
            )

    if part_ids:
        parts = (
            db.execute(select(SparePart).where(SparePart.id.in_(part_ids)))
            .scalars()
            .all()
        )
        for part in parts:
            kw = part.search_keyword or part.part_name
            results.append(
                {
                    "spare_part_id": part.id,
                    "part_name": part.part_name,
                    "keyword": kw,
                    "search_url": build_search_url(kw, platform),
                    "platform": platform,
                    "price_min": part.price_min,
                    "price_max": part.price_max,
                    "availability": (
                        "tersedia" if (part.price_min or part.price_max) else "tidak diketahui"
                    ),
                }
            )

    if keywords:
        for kw in keywords:
            results.append(
                {
                    "keyword": kw,
                    "search_url": build_search_url(kw, platform),
                    "platform": platform,
                    "price_min": None,
                    "price_max": None,
                    "availability": "tidak ada data DB",
                }
            )

    # dedupe by keyword, keep first occurrence
    seen: set[str] = set()
    deduped: list[dict[str, Any]] = []
    for r in results:
        if r["keyword"] not in seen:
            seen.add(r["keyword"])
            deduped.append(r)
    return deduped


def track_purchase_link_click(
    db: Session,
    keyword: str,
    platform: str = "google",
    spare_part_id: str | None = None,
    ip_hash: str | None = None,
    ua: str | None = None,
) -> str:
    """Catat event klik link pembelian dan kembalikan id catatan."""
    click = PurchaseLinkClick(
        spare_part_id=spare_part_id,
        keyword=keyword,
        platform=platform,
        ip_hash=ip_hash,
        ua=ua,
    )
    db.add(click)
    db.flush()
    return click.id


def click_summary(db: Session) -> list[dict[str, Any]]:
    """Ringkasan klik per keyword/platform untuk admin."""
    rows = (
        db.execute(
            select(
                PurchaseLinkClick.keyword,
                PurchaseLinkClick.platform,
                func.count(PurchaseLinkClick.id).label("total"),
            )
            .group_by(PurchaseLinkClick.keyword, PurchaseLinkClick.platform)
            .order_by(func.count(PurchaseLinkClick.id).desc())
        )
        .all()
    )
    return [
        {"keyword": r[0], "platform": r[1], "clicks": int(r[2])} for r in rows
    ]
