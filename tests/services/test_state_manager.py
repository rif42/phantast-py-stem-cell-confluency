"""Tests for state manager module."""

import sys
import os
import tempfile

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from unittest.mock import patch, MagicMock


@pytest.fixture(autouse=True, scope="module")
def _cleanup_pyqt6_mock():
    """Remove module-level PyQt6 mocks after this module to protect UI tests."""
    yield
    for key in list(sys.modules.keys()):
        if key == "PyQt6" or key.startswith("PyQt6."):
            del sys.modules[key]


# Mock PyQt6 before importing the module
mock_qsettings = MagicMock()
mock_pyqt6_core = MagicMock()
mock_pyqt6_core.QSettings = MagicMock(return_value=mock_qsettings)

sys.modules["PyQt6"] = MagicMock()
sys.modules["PyQt6.QtCore"] = mock_pyqt6_core

from src.services.state_manager import AppStateManager


class TestAppStateManager:
    def setup_method(self):
        """Reset mocks before each test."""
        mock_qsettings.reset_mock()
        # Clean env var
        if "PHANTASTLAB_SESSION_ACTIVE" in os.environ:
            del os.environ["PHANTASTLAB_SESSION_ACTIVE"]

    def teardown_method(self):
        if "PHANTASTLAB_SESSION_ACTIVE" in os.environ:
            del os.environ["PHANTASTLAB_SESSION_ACTIVE"]

    def test_is_flagged_qsettings_true(self):
        mock_qsettings.value.return_value = True
        p = AppStateManager()
        assert p.is_flagged() is True

    def test_is_flagged_qsettings_false(self):
        mock_qsettings.value.return_value = False
        p = AppStateManager()
        # No AppData file, no env var
        with patch.object(p, "_read_appdata", return_value=None):
            assert p.is_flagged() is False

    def test_is_flagged_appdata(self):
        mock_qsettings.value.return_value = False
        p = AppStateManager()
        with patch.object(p, "_read_appdata", return_value="1"):
            assert p.is_flagged() is True

    def test_is_flagged_env_var(self):
        mock_qsettings.value.return_value = False
        os.environ["PHANTASTLAB_SESSION_ACTIVE"] = "1"
        p = AppStateManager()
        with patch.object(p, "_read_appdata", return_value=None):
            assert p.is_flagged() is True

    def test_is_flagged_all_clear(self):
        mock_qsettings.value.return_value = False
        p = AppStateManager()
        with patch.object(p, "_read_appdata", return_value=None):
            assert p.is_flagged() is False

    def test_set_flagged(self):
        p = AppStateManager()
        with patch.object(p, "_write_appdata", return_value=True):
            result = p.set_flagged()
        assert result is True
        mock_qsettings.setValue.assert_called_once_with("app/session_state", True)
        assert os.environ.get("PHANTASTLAB_SESSION_ACTIVE") == "1"

    def test_clear_flagged(self):
        os.environ["PHANTASTLAB_SESSION_ACTIVE"] = "1"
        p = AppStateManager()
        with patch.object(p, "_delete_appdata", return_value=True):
            result = p.clear_flagged()
        assert result is True
        mock_qsettings.remove.assert_called_once_with("app/session_state")
        assert "PHANTASTLAB_SESSION_ACTIVE" not in os.environ

    def test_appdata_write_and_read(self):
        p = AppStateManager()
        with tempfile.TemporaryDirectory() as tmpdir:
            with patch.object(
                p,
                "_get_appdata_path",
                return_value=os.path.join(tmpdir, ".phantastlab_session"),
            ):
                assert p._write_appdata("1") is True
                assert p._read_appdata() == "1"

    def test_appdata_delete(self):
        p = AppStateManager()
        with tempfile.TemporaryDirectory() as tmpdir:
            path = os.path.join(tmpdir, ".phantastlab_session")
            with open(path, "w") as f:
                f.write("1")
            with patch.object(p, "_get_appdata_path", return_value=path):
                assert p._delete_appdata() is True
                assert not os.path.exists(path)

    def test_appdata_read_nonexistent(self):
        p = AppStateManager()
        with tempfile.TemporaryDirectory() as tmpdir:
            with patch.object(
                p, "_get_appdata_path", return_value=os.path.join(tmpdir, "nonexistent")
            ):
                assert p._read_appdata() is None

    def test_appdata_delete_nonexistent(self):
        p = AppStateManager()
        with tempfile.TemporaryDirectory() as tmpdir:
            with patch.object(
                p, "_get_appdata_path", return_value=os.path.join(tmpdir, "nonexistent")
            ):
                assert p._delete_appdata() is True


class TestModuleFunctions:
    def setup_method(self):
        if "PHANTASTLAB_SESSION_ACTIVE" in os.environ:
            del os.environ["PHANTASTLAB_SESSION_ACTIVE"]

    @patch("src.services.state_manager._get_persistence")
    def test_is_session_blocked(self, mock_get):
        from src.services.state_manager import is_session_blocked

        mock_get.return_value.is_flagged.return_value = True
        assert is_session_blocked() is True

    @patch("src.services.state_manager._get_persistence")
    def test_set_session_block(self, mock_get):
        from src.services.state_manager import set_session_block

        mock_get.return_value.set_flagged.return_value = True
        assert set_session_block() is True

    @patch("src.services.state_manager._get_persistence")
    def test_clear_session_block(self, mock_get):
        from src.services.state_manager import clear_session_block

        mock_get.return_value.clear_flagged.return_value = True
        assert clear_session_block() is True
