"""
Core Killswitch Evaluator

Implements the startup decision matrix for PhantastLab.
Ties together: fingerprint, persistence, HMAC verification, and server check.
"""

import os
import json
import time
import urllib.request
from typing import Optional

from src.services.hw_fingerprint import get_or_create_machine_id
from src.services.killswitch_persistence import (
    is_kill_flag_set,
    set_kill_flag,
    clear_kill_flag,
)
from src.services.killswitch_hmac import verify_response
from src.services.killswitch_obfuscation import deobfuscate_string, generate_key


# Configuration - obfuscated strings
NETWORK_TIMEOUT = 2  # seconds
REPLAY_WINDOW = 300  # 5 minutes in seconds

# Obfuscated configuration - run `python encode_strings.py` to generate your own values
# The default HMAC secret is "placeholder-change-me" - you MUST replace it with your actual secret
_OBFUSCATED_URL = "RGPnlRtKfTYeEVccGObpkAF0+4ALG3xpBhhYBg307slPf/aGA14ldhwSUwAfqf6BWjg="
_OBFUSCATED_HMAC_SECRET = "H3L11VkRNnpaHQ4UWbL41x929oBaSWooXBwBRFiw+4UbJ/HdWRVqelhIA0JZ5KuGHifx1FATZy5cHAEQWrGi1A=="

# Deobfuscated at module load time
_SERVER_URL = deobfuscate_string(_OBFUSCATED_URL, generate_key())
_HMAC_SECRET = deobfuscate_string(_OBFUSCATED_HMAC_SECRET, generate_key())


def _get_server_url() -> str:
    """Get server URL from override or default."""
    return os.environ.get("KILLSWITCH_URL_OVERRIDE", _SERVER_URL)


def _check_server(machine_id: str) -> Optional[dict]:
    """
    Check the server for kill status.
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


def _verify_server_response(response: dict) -> bool:
    """Verify server response HMAC signature and timestamp."""
    try:
        status = response.get("status")
        ts = response.get("ts")
        sig = response.get("sig")

        if not all([status, ts, sig]):
            return False

        # Check timestamp is within replay window
        current_time = int(time.time())
        if abs(current_time - ts) > REPLAY_WINDOW:
            return False

        # Verify HMAC
        secret = os.environ.get("KILLSWITCH_HMAC_SECRET", _HMAC_SECRET)
        return verify_response(status, ts, sig, secret)

    except Exception:
        return False


def is_startup_allowed() -> bool:
    """
    Main entry point - checks if startup should be allowed.

    Decision matrix:
    - Row 1: No flag, server ok -> allow
    - Row 2: No flag, server kill -> block + set flags
    - Row 3: No flag, server unkill -> allow
    - Row 4: Flag set, server ok -> allow + clear flags
    - Row 5: Flag set, server kill -> block
    - Row 6: Flag set, server unkill -> allow + clear flags
    - Row 7: No flag, offline -> allow (fail-open)
    - Row 8: Flag set, offline -> block (fail-closed)
    - Row 9: Malformed response -> allow (fail-open)
    - Row 10: Invalid HMAC -> allow (fail-open)
    """
    local_flag = is_kill_flag_set()

    if not local_flag:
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
        if local_flag:
            clear_kill_flag()
        return True

    elif status == "kill":
        if not local_flag:
            set_kill_flag()
        return False

    elif status == "unkill":
        if local_flag:
            clear_kill_flag()
        return True

    else:
        return True  # Row 9


if __name__ == "__main__":
    print(f"Startup allowed: {is_startup_allowed()}")
