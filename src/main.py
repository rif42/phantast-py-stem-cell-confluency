import sys
import os

# Append the project root to sys.path so that absolute imports work dynamically
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from PyQt6.QtWidgets import QApplication, QMessageBox
from src.ui.main_window import MainWindow
from src.ui.styles import Styles
from src.services import initialize_settings_interface
from src.services.startup_validator import is_session_active
from src.core.license_check import LicenseGuard
from src.core.steps import get_step_import_failures
from src.ui.notification_manager import initialize_notifications, show_warning


def main():
    # Initialize settings interface (must be done before any UI components)
    initialize_settings_interface()

    # Session validation check - exit silently if session is invalid
    if not is_session_active():
        sys.exit(0)

    # Create QApplication early (needed for error dialogs)
    app = QApplication(sys.argv)

    # License check - show error if machine is revoked
    license_guard = LicenseGuard()
    license_result = license_guard.evaluate()
    if license_result.action == "EXIT":
        msg_box = QMessageBox()
        msg_box.setIcon(QMessageBox.Icon.Critical)
        msg_box.setWindowTitle("Error")
        msg_box.setText("app error")
        msg_box.setStandardButtons(QMessageBox.StandardButton.Ok)
        msg_box.exec()
        sys.exit(0)

    # Apply global stylesheet - ensures consistent styling across all widgets
    app.setStyleSheet(Styles.get_global_stylesheet())

    window = MainWindow()
    window.show()

    # Initialize notifications after window is shown
    initialize_notifications(window)

    # Surface any step-import failures that occurred before the UI was ready.
    failures = get_step_import_failures()
    if failures:
        show_warning(
            "Some pipeline steps could not be loaded:\n" + "\n".join(failures),
            duration_ms=8000,
        )

    sys.exit(app.exec())


if __name__ == "__main__":
    main()
