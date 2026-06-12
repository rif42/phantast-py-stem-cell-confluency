"""Integration tests for session validation - full flow with mocked network."""

import sys
import os
import json
import time
from unittest.mock import patch, MagicMock, MagicMock as Mock
from io import BytesIO

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

# Mock PyQt6
mock_qsettings = MagicMock()
mock_pyqt6 = MagicMock()
mock_pyqt6.QtCore.QSettings = MagicMock(return_value=mock_qsettings)
sys.modules["PyQt6"] = MagicMock()
sys.modules["PyQt6.QtCore"] = mock_pyqt6.QtCore


@pytest.fixture(autouse=True, scope="module")
def _cleanup_pyqt6_mock():
    """Remove module-level PyQt6 mocks after this module to protect UI tests."""
    yield
    for key in list(sys.modules.keys()):
        if key == "PyQt6" or key.startswith("PyQt6."):
            del sys.modules[key]

from src.services.startup_validator import is_session_active
from src.services.auth_signature import sign_payload


def _mock_urlopen_response(data_dict):
    """Create a mock urlopen context manager that returns JSON data."""
    response_data = json.dumps(data_dict).encode()
    mock_resp = MagicMock()
    mock_resp.read.return_value = response_data
    mock_resp.__enter__ = MagicMock(return_value=mock_resp)
    mock_resp.__exit__ = MagicMock(return_value=False)
    return mock_resp


class TestIntegration:
    """Test full flow: server response -> signature verify -> persistence."""

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    def test_full_ok_flow(self, mock_urlopen, mock_flag):
        """Server returns ok, no local flag -> allow"""
        secret = "placeholder-change-me"
        ts = int(time.time())
        sig = sign_payload("ok", ts, secret)
        resp = _mock_urlopen_response({"status": "ok", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    @patch("src.services.startup_validator.set_session_block")
    def test_full_kill_flow_sets_flag(self, mock_set, mock_urlopen, mock_flag):
        """Server returns kill, no local flag -> block + set flag"""
        secret = "placeholder-change-me"
        ts = int(time.time())
        sig = sign_payload("kill", ts, secret)
        resp = _mock_urlopen_response({"status": "kill", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        assert is_session_active() is False
        mock_set.assert_called_once()

    @patch("src.services.startup_validator.is_session_blocked", return_value=True)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    @patch("src.services.startup_validator.clear_session_block")
    def test_full_unkill_clears_flag(self, mock_clear, mock_urlopen, mock_flag):
        """Server returns unkill, local flag set -> allow + clear flag"""
        secret = "placeholder-change-me"
        ts = int(time.time())
        sig = sign_payload("unkill", ts, secret)
        resp = _mock_urlopen_response({"status": "unkill", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        assert is_session_active() is True
        mock_clear.assert_called_once()

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    def test_network_error_allows(self, mock_urlopen, mock_flag):
        """Network error -> fail-open (allow) when no flag"""
        mock_urlopen.side_effect = Exception("Network error")
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=True)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    def test_network_error_blocks_with_flag(self, mock_urlopen, mock_flag):
        """Network error -> fail-closed (block) when flag set"""
        mock_urlopen.side_effect = Exception("Network error")
        assert is_session_active() is False

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    def test_hmac_signed_roundtrip(self, mock_urlopen, mock_flag):
        """Verify HMAC signature round-trips correctly between sign and verify."""
        secret = "placeholder-change-me"
        ts = int(time.time())

        # Sign on "server side"
        sig = sign_payload("ok", ts, secret)
        resp = _mock_urlopen_response({"status": "ok", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp

        # Client verifies and allows
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator.urllib.request.urlopen")
    def test_wrong_hmac_secret_rejects(self, mock_urlopen, mock_flag):
        """Signed with wrong secret -> HMAC fails -> fail-open (allow)."""
        ts = int(time.time())
        sig = sign_payload("kill", ts, "wrong-secret")
        resp = _mock_urlopen_response({"status": "kill", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        # HMAC mismatch -> treated as invalid -> allow (fail-open)
        assert is_session_active() is True
