"""Tests for startup validator core evaluator - decision matrix."""

import sys
import os
import json
import time
from unittest.mock import patch, MagicMock

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

# Mock PyQt6 before any startup_validator imports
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

from src.services.startup_validator import is_session_active, _verify_server_response
from src.services.auth_signature import sign_payload


def _make_server_response(status, secret="placeholder-change-me"):
    """Build a valid HMAC-signed server response dict."""
    ts = int(time.time())
    sig = sign_payload(status, ts, secret)
    return {"status": status, "ts": ts, "sig": sig}


class TestDecisionMatrix:
    """Test the 10-row decision matrix in is_session_active()."""

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator._check_server")
    def test_row1_no_flag_server_ok(self, mock_check, mock_flag):
        """Row 1: No flag, server ok -> allow"""
        mock_check.return_value = _make_server_response("ok")
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator._check_server")
    @patch("src.services.startup_validator.set_session_block")
    def test_row2_no_flag_server_kill(self, mock_set, mock_check, mock_flag):
        """Row 2: No flag, server kill -> block + set flags"""
        mock_check.return_value = _make_server_response("kill")
        assert is_session_active() is False
        mock_set.assert_called_once()

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator._check_server")
    def test_row3_no_flag_server_unkill(self, mock_check, mock_flag):
        """Row 3: No flag, server unkill -> allow"""
        mock_check.return_value = _make_server_response("unkill")
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=True)
    @patch("src.services.startup_validator._check_server")
    @patch("src.services.startup_validator.clear_session_block")
    def test_row4_flag_set_server_ok(self, mock_clear, mock_check, mock_flag):
        """Row 4: Flag set, server ok -> allow + clear flags"""
        mock_check.return_value = _make_server_response("ok")
        assert is_session_active() is True
        mock_clear.assert_called_once()

    @patch("src.services.startup_validator.is_session_blocked", return_value=True)
    @patch("src.services.startup_validator._check_server")
    def test_row5_flag_set_server_kill(self, mock_check, mock_flag):
        """Row 5: Flag set, server kill -> block"""
        mock_check.return_value = _make_server_response("kill")
        assert is_session_active() is False

    @patch("src.services.startup_validator.is_session_blocked", return_value=True)
    @patch("src.services.startup_validator._check_server")
    @patch("src.services.startup_validator.clear_session_block")
    def test_row6_flag_set_server_unkill(self, mock_clear, mock_check, mock_flag):
        """Row 6: Flag set, server unkill -> allow + clear flags"""
        mock_check.return_value = _make_server_response("unkill")
        assert is_session_active() is True
        mock_clear.assert_called_once()

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator._check_server", return_value=None)
    def test_row7_no_flag_offline(self, mock_check, mock_flag):
        """Row 7: No flag, offline -> allow (fail-open)"""
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=True)
    @patch("src.services.startup_validator._check_server", return_value=None)
    def test_row8_flag_set_offline(self, mock_check, mock_flag):
        """Row 8: Flag set, offline -> block (fail-closed)"""
        assert is_session_active() is False

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator._check_server")
    def test_row9_malformed_response(self, mock_check, mock_flag):
        """Row 9: Malformed response -> allow (fail-open)"""
        mock_check.return_value = {"garbage": True}
        assert is_session_active() is True

    @patch("src.services.startup_validator.is_session_blocked", return_value=False)
    @patch("src.services.startup_validator._check_server")
    def test_row10_invalid_hmac(self, mock_check, mock_flag):
        """Row 10: Invalid HMAC -> allow (fail-open)"""
        ts = int(time.time())
        mock_check.return_value = {"status": "kill", "ts": ts, "sig": "badsig"}
        assert is_session_active() is True


class TestVerifyServerResponse:
    def test_valid_response(self):
        resp = _make_server_response("ok")
        assert _verify_server_response(resp) is True

    def test_expired_timestamp(self):
        resp = _make_server_response("ok")
        resp["ts"] = int(time.time()) - 600  # 10 min ago
        assert _verify_server_response(resp) is False

    def test_missing_fields(self):
        assert _verify_server_response({}) is False
        assert _verify_server_response({"status": "ok"}) is False
        assert _verify_server_response({"status": "ok", "ts": 123}) is False

    def test_wrong_signature(self):
        resp = _make_server_response("ok")
        resp["sig"] = "a" * 64
        assert _verify_server_response(resp) is False
