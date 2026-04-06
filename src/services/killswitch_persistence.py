"""
Killswitch Persistence Module - Multi-backend persistence for kill flags.
"""

import os
from datetime import datetime
from typing import Optional

# QSettings requires PyQt - import it here for the persistence layer
from PyQt6.QtCore import QSettings


class KillswitchPersistence:
    """Multi-backend persistence for kill flags."""

    QSETTINGS_KEY = "killswitch/killed"
    APPDATA_FILENAME = ".phantastlab_kill"
    ENV_VAR_NAME = "PHANTASTLAB_KILLED"

    def __init__(self):
        self._qsettings = QSettings("PhantastLab", "PhantastLab")

    def _get_appdata_path(self) -> str:
        """Get path to hidden AppData file."""
        appdata = os.environ.get("APPDATA", os.path.expanduser("~"))
        return os.path.join(appdata, "PhantastLab", self.APPDATA_FILENAME)

    def _read_appdata(self) -> Optional[str]:
        """Read kill flag from AppData file."""
        path = self._get_appdata_path()
        try:
            if os.path.exists(path):
                with open(path, "r") as f:
                    return f.read().strip()
        except Exception:
            pass
        return None

    def _write_appdata(self, value: str) -> bool:
        """Write kill flag to AppData file."""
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

    def is_killed(self) -> bool:
        """Check if any backend has the kill flag."""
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

    def set_killed(self) -> bool:
        """Set kill flag on all backends."""
        success = True
        # QSettings
        self._qsettings.setValue(self.QSETTINGS_KEY, True)
        # AppData
        if not self._write_appdata("1"):
            success = False
        # Env var (process-level only)
        os.environ[self.ENV_VAR_NAME] = "1"
        return success

    def clear_killed(self) -> bool:
        """Clear kill flag from all backends."""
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
_persistence = None


def _get_persistence() -> KillswitchPersistence:
    global _persistence
    if _persistence is None:
        _persistence = KillswitchPersistence()
    return _persistence


def is_kill_flag_set() -> bool:
    """Check if kill flag is set."""
    return _get_persistence().is_killed()


def set_kill_flag() -> bool:
    """Set kill flag."""
    return _get_persistence().set_killed()


def clear_kill_flag() -> bool:
    """Clear kill flag."""
    return _get_persistence().clear_killed()


if __name__ == "__main__":
    p = _get_persistence()
    print(f"Kill flag set: {p.is_killed()}")
