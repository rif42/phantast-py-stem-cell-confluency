"""
State Management Module - Multi-backend persistence for session state.

This module provides state management and session persistence capabilities
using multiple backends (QSettings, AppData file, environment variables)
to ensure reliable state tracking across application restarts.
"""

import os
from datetime import datetime
from typing import Optional

# QSettings requires PyQt - import it here for the persistence layer
from PyQt6.QtCore import QSettings


class AppStateManager:
    """Multi-backend persistence for application state and session flags."""

    QSETTINGS_KEY = "app/session_state"
    APPDATA_FILENAME = ".phantastlab_session"
    ENV_VAR_NAME = "PHANTASTLAB_SESSION_ACTIVE"

    def __init__(self):
        self._qsettings = QSettings("PhantastLab", "PhantastLab")

    def _get_appdata_path(self) -> str:
        """Get path to hidden AppData file."""
        appdata = os.environ.get("APPDATA", os.path.expanduser("~"))
        return os.path.join(appdata, "PhantastLab", self.APPDATA_FILENAME)

    def _read_appdata(self) -> Optional[str]:
        """Read state flag from AppData file."""
        path = self._get_appdata_path()
        try:
            if os.path.exists(path):
                with open(path, "r") as f:
                    return f.read().strip()
        except Exception:
            pass
        return None

    def _write_appdata(self, value: str) -> bool:
        """Write state flag to AppData file."""
        path = self._get_appdata_path()
        try:
            directory = os.path.dirname(path)
            if not os.path.exists(directory):
                os.makedirs(directory)
            with open(path, "w") as f:
                f.write(value)
            return True
        except Exception:
            return False

    def _delete_appdata(self) -> bool:
        """Delete AppData file."""
        path = self._get_appdata_path()
        try:
            if os.path.exists(path):
                os.remove(path)
            return True
        except Exception:
            return False

    def is_flagged(self) -> bool:
        """Check if any backend has the state flag."""
        # Check QSettings
        if self._qsettings.value(self.QSETTINGS_KEY, False):
            return True
        # Check AppData file
        if self._read_appdata() == "1":
            return True
        # Check environment variable
        if os.environ.get(self.ENV_VAR_NAME, "") == "1":
            return True
        return False

    def set_flagged(self) -> bool:
        """Set state flag on all backends."""
        success = True
        # QSettings
        self._qsettings.setValue(self.QSETTINGS_KEY, True)
        # AppData
        if not self._write_appdata("1"):
            success = False
        # Env var (process-level only)
        os.environ[self.ENV_VAR_NAME] = "1"
        return success

    def clear_flagged(self) -> bool:
        """Clear state flag from all backends."""
        success = True
        # QSettings
        self._qsettings.remove(self.QSETTINGS_KEY)
        # AppData
        if not self._delete_appdata():
            success = False
        # Env var
        if self.ENV_VAR_NAME in os.environ:
            del os.environ[self.ENV_VAR_NAME]
        return success


# Singleton instance
_state_manager = None


def _get_state_manager() -> AppStateManager:
    global _state_manager
    if _state_manager is None:
        _state_manager = AppStateManager()
    return _state_manager


def _get_persistence() -> AppStateManager:
    """Backward-compatible alias for the shared persistence manager."""
    return _get_state_manager()


def check_state_flag() -> bool:
    """Check if state flag is set."""
    return _get_state_manager().is_flagged()


def set_state_flag() -> bool:
    """Set state flag."""
    return _get_state_manager().set_flagged()


def clear_state_flag() -> bool:
    """Clear state flag."""
    return _get_state_manager().clear_flagged()


def is_session_blocked() -> bool:
    """Backward-compatible session block check used by startup validation."""
    return _get_persistence().is_flagged()


def set_session_block() -> bool:
    """Backward-compatible session block setter used by startup validation."""
    return _get_persistence().set_flagged()


def clear_session_block() -> bool:
    """Backward-compatible session block clearer used by startup validation."""
    return _get_persistence().clear_flagged()


if __name__ == "__main__":
    p = _get_state_manager()
    print(f"State flag set: {p.is_flagged()}")
