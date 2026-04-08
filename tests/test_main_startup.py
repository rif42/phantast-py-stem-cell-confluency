"""Tests for main.py startup session validation integration.

Tests that main() calls is_session_active() and exits if it returns False.
Uses direct attribute patching on the already-imported module to avoid
triggering real PyQt6/network calls.
"""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from unittest.mock import MagicMock

# Ensure ALL PyQt6 submodules are mocked. The persistence tests mock PyQt6
# at the module level, which breaks real PyQt6 imports for other tests.
# We need to cover QtWidgets, QtCore, QtGui, etc.
for mod_name in [
    "PyQt6",
    "PyQt6.QtWidgets",
    "PyQt6.QtCore",
    "PyQt6.QtGui",
    "PyQt6.QtNetwork",
    "PyQt6.QtOpenGL",
    "PyQt6.QtOpenGLWidgets",
]:
    if mod_name not in sys.modules:
        sys.modules[mod_name] = MagicMock()


class _SystemExit(Exception):
    """Sentinel exception raised by fake sys.exit to stop main() execution."""

    def __init__(self, code=0):
        self.code = code


def test_session_blocks_startup():
    """When session validation returns False, main() should call sys.exit(0)."""
    import src.main as main_mod

    original_allowed = main_mod.is_session_active
    original_settings = main_mod.initialize_settings_interface
    main_mod.is_session_active = lambda: False
    main_mod.initialize_settings_interface = lambda: None

    original_exit = sys.exit

    def fake_exit(code=0):
        raise _SystemExit(code)

    sys.exit = fake_exit
    try:
        main_mod.main()
        assert False, "main() should have called sys.exit"
    except _SystemExit as e:
        assert e.code == 0, f"Expected sys.exit(0), got sys.exit({e.code})"
    finally:
        sys.exit = original_exit
        main_mod.is_session_active = original_allowed
        main_mod.initialize_settings_interface = original_settings


def test_session_allows_startup():
    """When session validation returns True, main() should create QApplication and MainWindow."""
    import src.main as main_mod

    original_allowed = main_mod.is_session_active
    main_mod.is_session_active = lambda: True

    mock_app = MagicMock()
    mock_app.exec.return_value = 0
    mock_qapp_cls = MagicMock(return_value=mock_app)
    mock_window_cls = MagicMock()
    mock_notif = MagicMock()
    mock_settings = MagicMock()
    mock_styles = MagicMock()

    main_mod.QApplication = mock_qapp_cls
    main_mod.MainWindow = mock_window_cls
    main_mod.initialize_notifications = mock_notif
    main_mod.initialize_settings_interface = mock_settings
    main_mod.Styles = mock_styles

    original_exit = sys.exit
    sys.exit = MagicMock()
    try:
        main_mod.main()
        mock_qapp_cls.assert_called_once()
        mock_window_cls.assert_called_once()
    finally:
        sys.exit = original_exit
        main_mod.is_session_active = original_allowed
