"""
Debug utility for killswitch system.

Tests each component individually to help diagnose issues.
Run with: python debug_killswitch.py
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def test_fingerprint():
    """Test hardware fingerprint generation."""
    print("=" * 50)
    print("1. Hardware Fingerprint")
    print("=" * 50)
    try:
        from src.services.hw_fingerprint import get_or_create_machine_id

        mid = get_or_create_machine_id()
        print(f"  Machine ID: {mid}")
        print(f"  Length: {len(mid)} (expected 64)")
        print(f"  OK: {len(mid) == 64}")
    except Exception as e:
        print(f"  ERROR: {e}")
    print()


def test_obfuscation():
    """Test string obfuscation round-trip."""
    print("=" * 50)
    print("2. Obfuscation Module")
    print("=" * 50)
    try:
        from src.services.killswitch_obfuscation import (
            encode_for_source,
            deobfuscate_string,
            generate_key,
        )

        test_str = "https://example.workers.dev"
        encoded = encode_for_source(test_str)
        key = generate_key()
        decoded = deobfuscate_string(encoded, key)
        print(f"  Input:    {test_str}")
        print(f"  Encoded:  {encoded}")
        print(f"  Decoded:  {decoded}")
        print(f"  OK: {test_str == decoded}")
    except Exception as e:
        print(f"  ERROR: {e}")
    print()


def test_hmac():
    """Test HMAC signing and verification."""
    print("=" * 50)
    print("3. HMAC Verification")
    print("=" * 50)
    try:
        from src.services.killswitch_hmac import sign_response, verify_response

        secret = "test-secret"
        ts = 1700000000
        status = "ok"
        sig = sign_response(status, ts, secret)
        valid = verify_response(status, ts, sig, secret)
        invalid = verify_response(status, ts, sig, "wrong-secret")
        print(f"  Signature: {sig}")
        print(f"  Valid sig: {valid}")
        print(f"  Invalid secret rejected: {not invalid}")
        print(f"  OK: {valid and not invalid}")
    except Exception as e:
        print(f"  ERROR: {e}")
    print()


def test_server_check():
    """Test server connectivity."""
    print("=" * 50)
    print("4. Server Check (Live)")
    print("=" * 50)
    try:
        from src.services.killswitch import _check_server, _get_server_url
        from src.services.hw_fingerprint import get_or_create_machine_id

        url = _get_server_url()
        print(f"  Server URL: {url}")
        mid = get_or_create_machine_id()
        print(f"  Machine ID: {mid}")
        result = _check_server(mid)
        if result:
            print(f"  Response: {result}")
            print(f"  Status: {result.get('status')}")
        else:
            print("  No response (server unreachable or error)")
    except Exception as e:
        print(f"  ERROR: {e}")
    print()


def test_killswitch_evaluator():
    """Test the main is_startup_allowed function."""
    print("=" * 50)
    print("5. Killswitch Evaluator")
    print("=" * 50)
    try:
        from src.services.killswitch import is_startup_allowed

        result = is_startup_allowed()
        print(f"  Startup allowed: {result}")
    except Exception as e:
        print(f"  ERROR: {e}")
    print()


if __name__ == "__main__":
    test_fingerprint()
    test_obfuscation()
    test_hmac()
    test_server_check()
    test_killswitch_evaluator()
