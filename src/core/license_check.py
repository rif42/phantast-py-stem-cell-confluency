"""
License Guard - Checks license status via Cloudflare Worker.

Pure Python (no PyQt6). CLI-runnable per AGENTS.md convention.
Uses machineid for fingerprinting, requests for HTTP, and
a local JSON cache for offline resilience.
"""

import json
import os
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

import machineid
import requests

# Action constants
PROCEED = "PROCEED"
EXIT = "EXIT"

# Configuration
DEFAULT_WORKER_URL = "https://phantastlab-license.phantast-check.workers.dev"
CONNECT_TIMEOUT = 5  # seconds
READ_TIMEOUT = 10  # seconds
CACHE_MAX_AGE_DAYS = 7


def get_machine_id() -> str:
    """Return the opaque machine identifier string."""
    return machineid.id()


def _cache_dir() -> str:
    """Return platform-appropriate cache directory."""
    if sys.platform == "win32":
        base = os.environ.get("APPDATA", os.path.expanduser("~"))
        return os.path.join(base, "PhantastLab")
    return os.path.join(os.path.expanduser("~"), ".phantastlab")


def _cache_path() -> str:
    """Return full path to the license cache file."""
    return os.path.join(_cache_dir(), ".license_cache")


@dataclass
class LicenseResult:
    """Result of a license evaluation."""

    action: str  # PROCEED or EXIT
    status: str  # "allowed", "revoked", "cached", "network_error", "unknown"


class LicenseGuard:
    """Checks license status by phoning home to the Cloudflare Worker."""

    def __init__(self, worker_url: str = DEFAULT_WORKER_URL) -> None:
        self._worker_url = worker_url.rstrip("/")

    def evaluate(self) -> LicenseResult:
        """
        Check license status.

        Flow:
            1. Get machine_id
            2. POST to Worker /check with {machine_id, timestamp}
            3. If "allowed" -> cache and return PROCEED
            4. If "revoked" -> return EXIT
            5. Network error -> check cache -> fail open
        """
        machine_id = get_machine_id()
        timestamp = int(time.time() * 1000)

        server_result = self._check_server(machine_id, timestamp)

        if server_result is not None:
            status = server_result.get("status")
            if status == "allowed":
                self._write_cache("allowed")
                return LicenseResult(action=PROCEED, status="allowed")
            if status == "revoked":
                return LicenseResult(action=EXIT, status="revoked")
            # Unknown status from server - treat as allowed, fail open
            return LicenseResult(action=PROCEED, status="unknown")

        # Network error - try cache
        cached = self._read_cache()
        if cached is not None:
            cached_status, cached_at = cached
            age_days = (datetime.now(tz=timezone.utc) - cached_at).days
            if cached_status == "allowed" and age_days < CACHE_MAX_AGE_DAYS:
                return LicenseResult(action=PROCEED, status="cached")

        # No cache or expired - fail open
        return LicenseResult(action=PROCEED, status="network_error")

    def _check_server(self, machine_id: str, timestamp: int) -> Optional[dict]:
        """POST to the Worker /check endpoint. Returns response dict or None."""
        url = f"{self._worker_url}/check"
        payload = {"machine_id": machine_id, "timestamp": timestamp}
        try:
            resp = requests.post(
                url,
                json=payload,
                headers={"User-Agent": "PhantastLab/1.0"},
                timeout=(CONNECT_TIMEOUT, READ_TIMEOUT),
            )
            resp.raise_for_status()
            return resp.json()
        except Exception:
            return None

    def _read_cache(self) -> Optional[tuple]:
        """
        Read cached license status.

        Returns (status_str, cached_at_datetime) or None.
        """
        path = _cache_path()
        try:
            if not os.path.exists(path):
                return None
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            status = data.get("status")
            cached_at_str = data.get("cached_at")
            if not status or not cached_at_str:
                return None
            cached_at = datetime.fromisoformat(cached_at_str)
            return (status, cached_at)
        except Exception:
            return None

    def _write_cache(self, status: str) -> None:
        """Write license status to local JSON cache file."""
        path = _cache_path()
        try:
            directory = os.path.dirname(path)
            if not os.path.exists(directory):
                os.makedirs(directory, exist_ok=True)
            data = {
                "status": status,
                "cached_at": datetime.now(tz=timezone.utc).isoformat(),
            }
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f)
        except Exception:
            pass  # Cache write failure is non-critical


if __name__ == "__main__":
    guard = LicenseGuard()
    result = guard.evaluate()
    sys.exit(0 if result.action == PROCEED else 1)
