"""Tests for killswitch persistence module."""

import sys
import os
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from unittest.mock import patch, MagicMock


# Mock PyQt6 before importing the module
mock_qsettings = MagicMock()
mock_pyqt6_core = MagicMock()
mock_pyqt6_core.QSettings = MagicMock(return_value=mock_qsettings)

sys.modules["PyQt6"] = MagicMock()
sys.modules["PyQt6.QtCore"] = mock_pyqt6_core

from src.services.killswitch_persistence import KillswitchPersistence


class TestKillswitchPersistence:
    def setup_method(self):
        """Reset mocks before each test."""
        mock_qsettings.reset_mock()
        # Clean env var
        if "PHANTASTLAB_KILLED" in os.environ:
            del os.environ["PHANTASTLAB_KILLED"]

    def teardown_method(self):
        if "PHANTASTLAB_KILLED" in os.environ:
            del os.environ["PHANTASTLAB_KILLED"]

    def test_is_killed_qsettings_true(self):
        mock_qsettings.value.return_value = True
        p = KillswitchPersistence()
        assert p.is_killed() is True

    def test_is_killed_qsettings_false(self):
        mock_qsettings.value.return_value = False
        p = KillswitchPersistence()
        # No AppData file, no env var
        with patch.object(p, "_read_appdata", return_value=None):
            assert p.is_killed() is False

    def test_is_killed_appdata(self):
        mock_qsettings.value.return_value = False
        p = KillswitchPersistence()
        with patch.object(p, "_read_appdata", return_value="1"):
            assert p.is_killed() is True

    def test_is_killed_env_var(self):
        mock_qsettings.value.return_value = False
        os.environ["PHANTASTLAB_KILLED"] = "1"
        p = KillswitchPersistence()
        with patch.object(p, "_read_appdata", return_value=None):
            assert p.is_killed() is True

    def test_is_killed_all_clear(self):
        mock_qsettings.value.return_value = False
        p = KillswitchPersistence()
        with patch.object(p, "_read_appdata", return_value=None):
            assert p.is_killed() is False

    def test_set_killed(self):
        p = KillswitchPersistence()
        with patch.object(p, "_write_appdata", return_value=True):
            result = p.set_killed()
        assert result is True
        mock_qsettings.setValue.assert_called_once_with("killswitch/killed", True)
        assert os.environ.get("PHANTASTLAB_KILLED") == "1"

    def test_clear_killed(self):
        os.environ["PHANTASTLAB_KILLED"] = "1"
        p = KillswitchPersistence()
        with patch.object(p, "_delete_appdata", return_value=True):
            result = p.clear_killed()
        assert result is True
        mock_qsettings.remove.assert_called_once_with("killswitch/killed")
        assert "PHANTASTLAB_KILLED" not in os.environ

    def test_appdata_write_and_read(self):
        p = KillswitchPersistence()
        with tempfile.TemporaryDirectory() as tmpdir:
            with patch.object(
                p,
                "_get_appdata_path",
                return_value=os.path.join(tmpdir, ".phantastlab_kill"),
            ):
                assert p._write_appdata("1") is True
                assert p._read_appdata() == "1"

    def test_appdata_delete(self):
        p = KillswitchPersistence()
        with tempfile.TemporaryDirectory() as tmpdir:
            path = os.path.join(tmpdir, ".phantastlab_kill")
            with open(path, "w") as f:
                f.write("1")
            with patch.object(p, "_get_appdata_path", return_value=path):
                assert p._delete_appdata() is True
                assert not os.path.exists(path)

    def test_appdata_read_nonexistent(self):
        p = KillswitchPersistence()
        with tempfile.TemporaryDirectory() as tmpdir:
            with patch.object(
                p, "_get_appdata_path", return_value=os.path.join(tmpdir, "nonexistent")
            ):
                assert p._read_appdata() is None

    def test_appdata_delete_nonexistent(self):
        p = KillswitchPersistence()
        with tempfile.TemporaryDirectory() as tmpdir:
            with patch.object(
                p, "_get_appdata_path", return_value=os.path.join(tmpdir, "nonexistent")
            ):
                assert p._delete_appdata() is True


class TestModuleFunctions:
    def setup_method(self):
        if "PHANTASTLAB_KILLED" in os.environ:
            del os.environ["PHANTASTLAB_KILLED"]

    @patch("src.services.killswitch_persistence._get_persistence")
    def test_is_kill_flag_set(self, mock_get):
        from src.services.killswitch_persistence import is_kill_flag_set

        mock_get.return_value.is_killed.return_value = True
        assert is_kill_flag_set() is True

    @patch("src.services.killswitch_persistence._get_persistence")
    def test_set_kill_flag(self, mock_get):
        from src.services.killswitch_persistence import set_kill_flag

        mock_get.return_value.set_killed.return_value = True
        assert set_kill_flag() is True

    @patch("src.services.killswitch_persistence._get_persistence")
    def test_clear_kill_flag(self, mock_get):
        from src.services.killswitch_persistence import clear_kill_flag

        mock_get.return_value.clear_killed.return_value = True
        assert clear_kill_flag() is True
