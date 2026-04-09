"""Secure string encoding utilities."""

import base64
import hashlib
import itertools


def xor_encode(data: bytes, key: bytes) -> bytes:
    """XOR each byte with key (cycling)."""
    return bytes(a ^ b for a, b in zip(data, itertools.cycle(key)))


def xor_decode(data: bytes, key: bytes) -> bytes:
    """XOR decode (same as encode - XOR is symmetric)."""
    return xor_encode(data, key)


def encode_secure(plaintext: str, key: bytes) -> str:
    """XOR encode then base64 encode."""
    data = plaintext.encode()
    encoded = xor_encode(data, key)
    return base64.b64encode(encoded).decode()


def decode_secure(encoded: str, key: bytes) -> str:
    """Base64 decode then XOR decode."""
    data = base64.b64decode(encoded)
    decoded = xor_decode(data, key)
    return decoded.decode()


def generate_key() -> bytes:
    """Generate deterministic 16-byte key from hardcoded seed."""
    seed = b"phantast-session-key-seed"
    return hashlib.sha256(seed).digest()[:16]


def encode_for_config(plaintext: str) -> str:
    """Encode string using default key."""
    key = generate_key()
    return encode_secure(plaintext, key)


def obfuscate_string(plaintext: str, key: bytes) -> str:
    """Backward-compatible alias for secure string encoding."""
    return encode_secure(plaintext, key)


def deobfuscate_string(encoded: str, key: bytes) -> str:
    """Backward-compatible alias for secure string decoding."""
    return decode_secure(encoded, key)


if __name__ == "__main__":
    key = generate_key()
    print(f"Key: {key.hex()}")
    text = "https://example.workers.dev"
    enc = encode_for_config(text)
    print(f"Encoded: {enc}")
    dec = decode_secure(enc, key)
    print(f"Decoded: {dec}")
