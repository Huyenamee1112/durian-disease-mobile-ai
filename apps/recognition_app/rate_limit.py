"""Small in-memory sliding-window rate limiter per client IP.

On Vercel each warm instance keeps its own counters, so this is a best-effort guard
against casual abuse (Gemini quota, CPU), not a hard global quota.
"""
from __future__ import annotations

import os
import threading
import time
from collections import defaultdict, deque

from flask import request

# endpoint -> (max requests, window seconds); override with RATE_LIMIT_<NAME>="count/seconds"
DEFAULT_LIMITS = {
    "agent": (15, 600),
    "predict": (40, 600),
    "tts": (40, 600),
}

_lock = threading.Lock()
_hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def _limit(name: str) -> tuple[int, int]:
    raw = os.environ.get(f"RATE_LIMIT_{name.upper()}", "")
    try:
        count, seconds = (int(part) for part in raw.split("/"))
        return count, seconds
    except ValueError:
        return DEFAULT_LIMITS[name]


def client_ip() -> str:
    # Vercel sets x-real-ip / x-forwarded-for itself; elsewhere only trust them behind ProxyFix.
    if os.environ.get("VERCEL"):
        forwarded = request.headers.get("x-real-ip") or request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.remote_addr or "unknown"


def retry_after(name: str) -> int | None:
    """Record one hit; return seconds to wait if the client is over the limit, else None."""
    count, window = _limit(name)
    if count <= 0:
        return None
    now = time.monotonic()
    key = (name, client_ip())
    with _lock:
        hits = _hits[key]
        while hits and hits[0] <= now - window:
            hits.popleft()
        if len(hits) >= count:
            return max(1, int(hits[0] + window - now))
        hits.append(now)
        if len(_hits) > 10_000:  # keep memory bounded on long-lived instances
            for stale in [k for k, v in _hits.items() if not v or v[-1] <= now - window]:
                del _hits[stale]
    return None


def reset() -> None:
    with _lock:
        _hits.clear()
