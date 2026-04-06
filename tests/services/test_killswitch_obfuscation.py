"""Tests for killswitch obfuscation module."""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from src.services.killswitch_obfuscation import (
    obfuscate_string,
    deobfuscate_string,
    generate_key,
    encode_for_source,
    xor_encode,
    xor_decode,
)


class TestXOREncodeDecode:
    def test_xor_roundtrip(self):
        data = b"hello world"
        key = b"secret"
        encoded = xor_encode(data, key)
        decoded = xor_decode(encoded, key)
        assert decoded == data

    def test_xor_is_symmetric(self):
        data = b"test data 123"
        key = b"key"
        assert xor_encode(data, key) == xor_decode(data, key)

    def test_xor_empty_data(self):
        assert xor_encode(b"", b"key") == b""

    def test_xor_single_byte_key(self):
        data = b"\x00\xff\x0f"
        key = b"\xff"
        result = xor_encode(data, key)
        assert result == b"\xff\x00\xf0"


class TestObfuscateString:
    def test_roundtrip(self):
        key = generate_key()
        plaintext = "https://phantast-check.phantast-check.workers.dev"
        encoded = obfuscate_string(plaintext, key)
        decoded = deobfuscate_string(encoded, key)
        assert decoded == plaintext

    def test_different_keys_produce_different_output(self):
        key1 = b"0123456789abcdef"
        key2 = b"fedcba9876543210"
        plaintext = "test string"
        enc1 = obfuscate_string(plaintext, key1)
        enc2 = obfuscate_string(plaintext, key2)
        assert enc1 != enc2

    def test_empty_string(self):
        key = generate_key()
        encoded = obfuscate_string("", key)
        decoded = deobfuscate_string(encoded, key)
        assert decoded == ""

    def test_non_ascii_characters(self):
        key = generate_key()
        plaintext = "héllo wörld 日本語"
        encoded = obfuscate_string(plaintext, key)
        decoded = deobfuscate_string(encoded, key)
        assert decoded == plaintext

    def test_output_is_valid_base64(self):
        import base64

        key = generate_key()
        encoded = obfuscate_string("some text", key)
        # Should not raise
        base64.b64decode(encoded)

    def test_long_string(self):
        key = generate_key()
        plaintext = "a" * 10000
        encoded = obfuscate_string(plaintext, key)
        decoded = deobfuscate_string(encoded, key)
        assert decoded == plaintext


class TestGenerateKey:
    def test_returns_16_bytes(self):
        key = generate_key()
        assert len(key) == 16

    def test_deterministic(self):
        key1 = generate_key()
        key2 = generate_key()
        assert key1 == key2

    def test_is_bytes(self):
        key = generate_key()
        assert isinstance(key, bytes)


class TestEncodeForSource:
    def test_roundtrip(self):
        plaintext = "https://example.workers.dev"
        encoded = encode_for_source(plaintext)
        key = generate_key()
        decoded = deobfuscate_string(encoded, key)
        assert decoded == plaintext

    def test_uses_default_key(self):
        plaintext = "test"
        encoded = encode_for_source(plaintext)
        # Decode with the same generate_key() used internally
        key = generate_key()
        decoded = deobfuscate_string(encoded, key)
        assert decoded == plaintext
