"""
Startup Session Validator

Implements the startup validation matrix for PhantastLab.
Ties together: fingerprint, persistence, auth verification, and server status check.
"""

import os
import json
import time
import urllib.request
from typing import Optional

from src.services.hw_fingerprint import get_or_create_machine_id
from src.services.state_manager import (
    is_session_blocked,
    set_session_block,
    clear_session_block,
)
from src.services.auth_signature import verify_response
from src.services.encoding_utils import deobfuscate_string, generate_key


# Configuration - obfuscated strings
NETWORK_TIMEOUT = 2  # seconds
REPLAY_WINDOW = 300  # 5 minutes in seconds
DEFAULT_SERVER_URL = "https://phantast-check.phantast-check.workers.dev"
DEFAULT_AUTH_SECRET = "placeholder-change-me"

# Obfuscated configuration - run `python encode_strings.py` to generate your own values
# The default auth secret is "placeholder-change-me" - you MUST replace it with your actual secret
_OBFUSCATED_URL = "RGPnlRtKfTYeEVccGObpkAF0+4ALG3xpBhhYBg307slPf/aGA14ldhwSUwAfqf6BWjg="
_OBFUSCATED_AUTH_SECRET = "H3L11VkRNnpaHQ4UWbL41x929oBaSWooXBwBRFiw+4UbJ/HdWRVqelhIA0JZ5KuGHifx1FATZy5cHAEQWrGi1A=="


def _decode_or_default(encoded: str, default: str) -> str:
    """Decode obfuscated config, falling back to a known-safe default."""
    try:
        return deobfuscate_string(encoded, generate_key())
    except Exception:
        return default


# Deobfuscated at module load time
_SERVER_URL = _decode_or_default(_OBFUSCATED_URL, DEFAULT_SERVER_URL)
_AUTH_SECRET = _decode_or_default(_OBFUSCATED_AUTH_SECRET, DEFAULT_AUTH_SECRET)


def _get_server_url() -> str:
    """Get server URL from override or default."""
    return os.environ.get("PHANTAST_SESSION_URL", _SERVER_URL)


def _fetch_server_status(machine_id: str) -> Optional[dict]:
    """
    Fetch the server for session status.
    Returns parsed JSON response dict, or None on any error.
    """
    base_url = _get_server_url().rstrip("/")
    url = f"{base_url}/check?id={machine_id}"

    try:
        req = urllib.request.Request(url, headers={"User-Agent": "PhantastLab/1.0"})
        with urllib.request.urlopen(req, timeout=NETWORK_TIMEOUT) as response:
            data = json.loads(response.read().decode())
            return data
    except Exception:
        # Any error = server unreachable
        return None


def _check_server(machine_id: str) -> Optional[dict]:
    """Backward-compatible alias for server status fetch."""
    return _fetch_server_status(machine_id)


def _verify_server_auth(response: dict) -> bool:
    """Verify server response auth signature and timestamp."""
    try:
        status = response.get("status")
        ts = response.get("ts")
        sig = response.get("sig")

        if not isinstance(status, str):
            return False

        if not isinstance(ts, int):
            return False

        if not isinstance(sig, str):
            return False

        # Check timestamp is within replay window
        current_time = int(time.time())
        if abs(current_time - ts) > REPLAY_WINDOW:
            return False

        # Verify signature
        secret = os.environ.get("PHANTAST_AUTH_SECRET", _AUTH_SECRET)
        return verify_response(status, ts, sig, secret)

    except Exception:
        return False


def _verify_server_response(response: dict) -> bool:
    """Backward-compatible alias for server response verification."""
    return _verify_server_auth(response)


def is_session_active() -> bool:
    """
    Main entry point - checks if the current session should be active.

    Decision matrix:
    - Row 1: No block, server ok -> allow
    - Row 2: No block, server block -> block + set flags
    - Row 3: No block, server unblock -> allow
    - Row 4: Block set, server ok -> allow + clear flags
    - Row 5: Block set, server block -> block
    - Row 6: Block set, server unblock -> allow + clear flags
    - Row 7: No block, offline -> allow (fail-open)
    - Row 8: Block set, offline -> block (fail-closed)
    - Row 9: Malformed response -> allow (fail-open)
    - Row 10: Invalid signature -> allow (fail-open)
    """
    local_block = is_session_blocked()

    if not local_block:
        server_response = _check_server(get_or_create_machine_id())
        if server_response is None:
            return True  # Row 7
    else:
        server_response = _check_server(get_or_create_machine_id())
        if server_response is None:
            return False  # Row 8

    if server_response is None:
        return True

    if not _verify_server_response(server_response):
        return True  # Row 10

    status = server_response.get("status")

    if status == "ok":
        if local_block:
            clear_session_block()
        return True

    elif status == "kill":
        if not local_block:
            set_session_block()
        return False

    elif status == "unkill":
        if local_block:
            clear_session_block()
        return True

    else:
        return True  # Row 9


if __name__ == "__main__":
    print(f"Session active: {is_session_active()}")
