"""In-memory TTL cache for frequent diagnosis queries.

Single-process TTL/LRU cache good enough for one worker. Marks `ponytail:` where
Redis replaces it in multi-worker deployments.

No heavy dependency: stdlib dict + OrderedDict + threading.Lock only.
"""

from __future__ import annotations

import threading
import time
from collections import OrderedDict
from typing import Any, Optional


class TTLCache:
    """Thread-safe dict cache with per-entry TTL and bounded LRU eviction."""

    def __init__(self, maxsize: int = 512, ttl_seconds: float = 300.0) -> None:
        self._maxsize = maxsize
        self._ttl = ttl_seconds
        self._store: "OrderedDict[str, tuple[float, Any]]" = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: str) -> Optional[Any]:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expiry, value = entry
            if now > expiry:
                del self._store[key]
                return None
            # LRU touch
            self._store.move_to_end(key)
            return value

    def set(self, key: str, value: Any) -> None:
        expiry = time.monotonic() + self._ttl
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = (expiry, value)
            while len(self._store) > self._maxsize:
                self._store.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def __len__(self) -> int:
        with self._lock:
            return len(self._store)


dx_cache = TTLCache(maxsize=512, ttl_seconds=300.0)
