"""Integration tests for killswitch - full flow with mocked network."""

import sys
import os
import json
import time
from unittest.mock import patch, MagicMock, MagicMock as Mock
from io import BytesIO

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

# Mock PyQt6
mock_qsettings = MagicMock()
mock_pyqt6 = MagicMock()
mock_pyqt6.QtCore.QSettings = MagicMock(return_value=mock_qsettings)
sys.modules["PyQt6"] = MagicMock()
sys.modules["PyQt6.QtCore"] = mock_pyqt6.QtCore

from src.services.killswitch import is_startup_allowed
from src.services.killswitch_hmac import sign_response


def _mock_urlopen_response(data_dict):
    """Create a mock urlopen context manager that returns JSON data."""
    response_data = json.dumps(data_dict).encode()
    mock_resp = MagicMock()
    mock_resp.read.return_value = response_data
    mock_resp.__enter__ = MagicMock(return_value=mock_resp)
    mock_resp.__exit__ = MagicMock(return_value=False)
    return mock_resp


class TestIntegration:
    """Test full flow: server response → HMAC verify → persistence."""

    @patch("src.services.killswitch.is_kill_flag_set", return_value=False)
    @patch("src.services.killswitch.urllib.request.urlopen")
    def test_full_ok_flow(self, mock_urlopen, mock_flag):
        """Server returns ok, no local flag → allow"""
        secret = "placeholder-change-me"
        ts = int(time.time())
        sig = sign_response("ok", ts, secret)
        resp = _mock_urlopen_response({"status": "ok", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        assert is_startup_allowed() is True

    @patch("src.services.killswitch.is_kill_flag_set", return_value=False)
    @patch("src.services.killswitch.urllib.request.urlopen")
    @patch("src.services.killswitch.set_kill_flag")
    def test_full_kill_flow_sets_flag(self, mock_set, mock_urlopen, mock_flag):
        """Server returns kill, no local flag → block + set flag"""
        secret = "placeholder-change-me"
        ts = int(time.time())
        sig = sign_response("kill", ts, secret)
        resp = _mock_urlopen_response({"status": "kill", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        assert is_startup_allowed() is False
        mock_set.assert_called_once()

    @patch("src.services.killswitch.is_kill_flag_set", return_value=True)
    @patch("src.services.killswitch.urllib.request.urlopen")
    @patch("src.services.killswitch.clear_kill_flag")
    def test_full_unkill_clears_flag(self, mock_clear, mock_urlopen, mock_flag):
        """Server returns unkill, local flag set → allow + clear flag"""
        secret = "placeholder-change-me"
        ts = int(time.time())
        sig = sign_response("unkill", ts, secret)
        resp = _mock_urlopen_response({"status": "unkill", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        assert is_startup_allowed() is True
        mock_clear.assert_called_once()

    @patch("src.services.killswitch.is_kill_flag_set", return_value=False)
    @patch("src.services.killswitch.urllib.request.urlopen")
    def test_network_error_allows(self, mock_urlopen, mock_flag):
        """Network error → fail-open (allow) when no flag"""
        mock_urlopen.side_effect = Exception("Network error")
        assert is_startup_allowed() is True

    @patch("src.services.killswitch.is_kill_flag_set", return_value=True)
    @patch("src.services.killswitch.urllib.request.urlopen")
    def test_network_error_blocks_with_flag(self, mock_urlopen, mock_flag):
        """Network error → fail-closed (block) when flag set"""
        mock_urlopen.side_effect = Exception("Network error")
        assert is_startup_allowed() is False

    @patch("src.services.killswitch.is_kill_flag_set", return_value=False)
    @patch("src.services.killswitch.urllib.request.urlopen")
    def test_hmac_signed_roundtrip(self, mock_urlopen, mock_flag):
        """Verify HMAC signature round-trips correctly between sign and verify."""
        secret = "placeholder-change-me"
        ts = int(time.time())

        # Sign on "server side"
        sig = sign_response("ok", ts, secret)
        resp = _mock_urlopen_response({"status": "ok", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp

        # Client verifies and allows
        assert is_startup_allowed() is True

    @patch("src.services.killswitch.is_kill_flag_set", return_value=False)
    @patch("src.services.killswitch.urllib.request.urlopen")
    def test_wrong_hmac_secret_rejects(self, mock_urlopen, mock_flag):
        """Signed with wrong secret → HMAC fails → fail-open (allow)."""
        ts = int(time.time())
        sig = sign_response("kill", ts, "wrong-secret")
        resp = _mock_urlopen_response({"status": "kill", "ts": ts, "sig": sig})
        mock_urlopen.return_value = resp
        # HMAC mismatch → treated as invalid → allow (fail-open)
        assert is_startup_allowed() is True
