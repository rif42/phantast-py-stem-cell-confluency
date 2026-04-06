"""String obfuscation utilities."""

import base64
import hashlib
import itertools


def xor_encode(data: bytes, key: bytes) -> bytes:
    """XOR each byte with key (cycling)."""
    return bytes(a ^ b for a, b in zip(data, itertools.cycle(key)))


def xor_decode(data: bytes, key: bytes) -> bytes:
    """XOR decode (same as encode - XOR is symmetric)."""
    return xor_encode(data, key)


def obfuscate_string(plaintext: str, key: bytes) -> str:
    """XOR encode then base64 encode."""
    data = plaintext.encode()
    encoded = xor_encode(data, key)
    return base64.b64encode(encoded).decode()


def deobfuscate_string(encoded: str, key: bytes) -> str:
    """Base64 decode then XOR decode."""
    data = base64.b64decode(encoded)
    decoded = xor_decode(data, key)
    return decoded.decode()


def generate_key() -> bytes:
    """Generate deterministic 16-byte key from hardcoded seed."""
    seed = b"phantast-killswitch-key-seed"
    return hashlib.sha256(seed).digest()[:16]


def encode_for_source(plaintext: str) -> str:
    """Obfuscate string using default key."""
    key = generate_key()
    return obfuscate_string(plaintext, key)


if __name__ == "__main__":
    key = generate_key()
    print(f"Key: {key.hex()}")
    text = "https://example.workers.dev"
    enc = encode_for_source(text)
    print(f"Encoded: {enc}")
    dec = deobfuscate_string(enc, key)
    print(f"Decoded: {dec}")
