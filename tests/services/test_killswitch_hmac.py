"""Tests for killswitch HMAC module."""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from src.services.killswitch_hmac import sign_response, verify_response


class TestSignResponse:
    def test_produces_hex_string(self):
        sig = sign_response("ok", 1700000000, "secret")
        assert isinstance(sig, str)
        assert all(c in "0123456789abcdef" for c in sig)

    def test_signature_length_is_64(self):
        # SHA-256 hex digest is 64 chars
        sig = sign_response("ok", 1700000000, "secret")
        assert len(sig) == 64

    def test_deterministic(self):
        sig1 = sign_response("ok", 1700000000, "secret")
        sig2 = sign_response("ok", 1700000000, "secret")
        assert sig1 == sig2

    def test_different_status_different_sig(self):
        sig_ok = sign_response("ok", 1700000000, "secret")
        sig_kill = sign_response("kill", 1700000000, "secret")
        assert sig_ok != sig_kill

    def test_different_timestamp_different_sig(self):
        sig1 = sign_response("ok", 1700000000, "secret")
        sig2 = sign_response("ok", 1700000001, "secret")
        assert sig1 != sig2

    def test_different_secret_different_sig(self):
        sig1 = sign_response("ok", 1700000000, "secret1")
        sig2 = sign_response("ok", 1700000000, "secret2")
        assert sig1 != sig2


class TestVerifyResponse:
    def test_valid_signature(self):
        secret = "test-secret"
        ts = 1700000000
        status = "ok"
        sig = sign_response(status, ts, secret)
        assert verify_response(status, ts, sig, secret) is True

    def test_wrong_secret(self):
        sig = sign_response("ok", 1700000000, "correct-secret")
        assert verify_response("ok", 1700000000, sig, "wrong-secret") is False

    def test_wrong_status(self):
        sig = sign_response("ok", 1700000000, "secret")
        assert verify_response("kill", 1700000000, sig, "secret") is False

    def test_wrong_timestamp(self):
        sig = sign_response("ok", 1700000000, "secret")
        assert verify_response("ok", 1700000001, sig, "secret") is False

    def test_wrong_signature(self):
        assert verify_response("ok", 1700000000, "0" * 64, "secret") is False

    def test_empty_secret(self):
        sig = sign_response("ok", 1700000000, "")
        assert verify_response("ok", 1700000000, sig, "") is True

    def test_kill_status(self):
        secret = "test-secret"
        ts = 1700000000
        sig = sign_response("kill", ts, secret)
        assert verify_response("kill", ts, sig, secret) is True

    def test_unkill_status(self):
        secret = "test-secret"
        ts = 1700000000
        sig = sign_response("unkill", ts, secret)
        assert verify_response("unkill", ts, sig, secret) is True
