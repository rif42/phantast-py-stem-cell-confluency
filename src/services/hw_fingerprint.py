"""
Hardware Fingerprint Module - Task 2

Generates a stable per-machine hardware ID using MAC address, disk serial, and hostname.
NO PyQt imports - pure Python module, CLI-testable.
"""

import os
import sys
import uuid
import platform
import subprocess
import hashlib


def get_appdata_path() -> str:
    """Get the AppData path for storing persistent files."""
    return os.environ.get("APPDATA", os.path.expanduser("~"))


def get_machine_id() -> str:
    """
    Generate a machine ID from hardware identifiers.

    Uses:
    - MAC address from uuid.getnode() (48-bit)
    - Disk serial from wmic (Windows) or fallback
    - Hostname from platform.node()

    Returns:
        SHA-256 hex digest (64 lowercase hex chars)
    """
    # Get MAC address
    mac = uuid.getnode()

    # Check if MAC is likely random (multicast bit set)
    # Random MACs have bit 0 of first octet set
    is_random_mac = (mac & 0x010000000000) != 0

    # Get hostname
    hostname = platform.node()

    # Get disk serial (Windows only)
    disk_serial = ""
    try:
        result = subprocess.run(
            ["wmic", "diskdrive", "get", "serialnumber"],
            capture_output=True,
            text=True,
            timeout=5,
        )
        # Parse output - skip first line (header), get first serial
        lines = result.stdout.strip().split("\n")
        if len(lines) >= 2:
            disk_serial = lines[1].strip()
    except (FileNotFoundError, subprocess.TimeoutExpired, Exception):
        # WMIC not available or failed - continue without disk serial
        pass

    # Build combined string
    # If MAC is random, include hostname earlier in hash for stability
    if is_random_mac:
        combined = f"{hostname}:{disk_serial}:{mac}"
    else:
        combined = f"{mac}:{disk_serial}:{hostname}"

    # SHA-256 hash
    return hashlib.sha256(combined.encode()).hexdigest()


def get_persistence_path() -> str:
    """Get path to persisted machine ID file."""
    return os.path.join(get_appdata_path(), ".phantastlab_mid")


def persist_machine_id(machine_id: str) -> None:
    """
    Persist the machine ID to AppData file.

    Args:
        machine_id: 64-character hex string
    """
    path = get_persistence_path()
    try:
        with open(path, "w") as f:
            f.write(machine_id)
    except OSError:
        # Persistence failure should not crash the app
        pass


def get_persisted_machine_id() -> str | None:
    """
    Retrieve persisted machine ID if it exists.

    Returns:
        64-char hex string if file exists and valid, None otherwise
    """
    path = get_persistence_path()
    try:
        if os.path.exists(path):
            with open(path, "r") as f:
                content = f.read().strip()
            if len(content) == 64 and content.isalnum():
                return content
    except OSError:
        pass
    return None


def get_or_create_machine_id() -> str:
    """
    Get existing or create new machine ID.

    Returns:
        64-character hex string
    """
    # Try to get existing persisted ID
    existing = get_persisted_machine_id()
    if existing is not None:
        return existing

    # Generate new ID
    new_id = get_machine_id()
    persist_machine_id(new_id)
    return new_id


if __name__ == "__main__":
    # CLI test
    print(f"Machine ID: {get_or_create_machine_id()}")
