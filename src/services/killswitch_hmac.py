"""HMAC verification for server responses."""

import hmac
import hashlib


def sign_response(status: str, ts: int, secret: str) -> str:
    """Generate HMAC-SHA256 signature for response."""
    payload = f"{status}:{ts}"
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()


def verify_response(status: str, ts: int, signature: str, secret: str) -> bool:
    """Verify HMAC-SHA256 signature."""
    expected = sign_response(status, ts, secret)
    return hmac.compare_digest(expected, signature)


if __name__ == "__main__":
    secret = "test-secret"
    ts = 1700000000
    status = "ok"
    sig = sign_response(status, ts, secret)
    print(f"Signature: {sig}")
    print(f"Valid: {verify_response(status, ts, sig, secret)}")
