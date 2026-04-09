"""HMAC signature utilities for payload authentication."""

import hmac
import hashlib


def sign_payload(status: str, ts: int, secret: str) -> str:
    """Generate HMAC-SHA256 signature for payload authentication."""
    payload = f"{status}:{ts}"
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()


def verify_payload(status: str, ts: int, signature: str, secret: str) -> bool:
    """Verify HMAC-SHA256 signature for payload authentication."""
    expected = sign_payload(status, ts, secret)
    return hmac.compare_digest(expected, signature)


def verify_response(status: str, ts: int, signature: str, secret: str) -> bool:
    """Backward-compatible alias for startup validation response checks."""
    return verify_payload(status, ts, signature, secret)


if __name__ == "__main__":
    secret = "test-secret"
    ts = 1700000000
    status = "ok"
    sig = sign_payload(status, ts, secret)
    print(f"Signature: {sig}")
    print(f"Valid: {verify_payload(status, ts, sig, secret)}")
