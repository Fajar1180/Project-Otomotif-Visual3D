"""Deterministic text embeddings for vehicle symptom retrieval.

Production-standard providers (OpenAI `text-embedding-3-small`, Cohere, local
sentence-transformers) sit behind network/API-key access. This module ships a
stdlib-only fallback so every code path works offline with zero dependencies:
a signed bag-of-embedding over unigram + bigram tokens, L2-normalized to 256
dimensions.

Vocabulary differences between provider embeddings and this fallback are
intentional: whichever side has the key (API key present) is used consistently
for a whole deployment, so the same corpus side never mixes dims.
"""

from __future__ import annotations

import hashlib
import math
import re
from typing import List

EMBEDDING_DIM = 256

_TOKEN_RE = re.compile(r"[a-z0-9]+")
_STOPWORDS = {
    "yang", "dan", "atau", "dengan", "pada", "di", "ke", "dari", "untuk",
    "saya", "kita", "ada", "adalah", "ini", "itu", "the", "and", "or", "with",
    "at", "to", "of", "for", "in", "is", "it", "this", "that", "a", "an",
}


def _tokens(text: str) -> List[str]:
    toks = _TOKEN_RE.findall(text.lower())
    return [t for t in toks if t not in _STOPWORDS]


def embed_text(text: str, dim: int = EMBEDDING_DIM) -> List[float]:
    """Signed hashed embedding over unigrams + bigrams. Deterministic.

    `h & 1` picks sign so collisions average out across dims. No randomness,
    no network, no ML package required.
    """
    vec = [0.0] * dim
    toks = _tokens(text)
    grams = toks + [f"{a}_{b}" for a, b in zip(toks, toks[1:])]
    for t in grams:
        h = int(hashlib.blake2b(t.encode("utf-8"), digest_size=8).hexdigest(), 16)
        vec[h % dim] += 1.0 if (h & 1) else -1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def cosine(a: List[float] | None, b: List[float] | None) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(y * y for y in b)) or 1.0
    return max(0.0, min(1.0, dot / (na * nb)))
