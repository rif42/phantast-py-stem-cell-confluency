import sys
import os

# Append the project root to sys.path so that absolute imports work dynamically
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from PyQt6.QtWidgets import QApplication
from src.ui.main_window import MainWindow
from src.ui.styles import Styles
from src.services import initialize_settings_interface
from src.services.killswitch import is_startup_allowed
from src.ui.notification_manager import initialize_notifications


def main():
    # Initialize settings interface (must be done before any UI components)
    initialize_settings_interface()

    # Killswitch check - exit silently if app is killed
    if not is_startup_allowed():
        sys.exit(0)

    app = QApplication(sys.argv)

    # Apply global stylesheet - ensures consistent styling across all widgets
    app.setStyleSheet(Styles.get_global_stylesheet())

    window = MainWindow()
    window.show()

    # Initialize notifications after window is shown
    initialize_notifications(window)

    sys.exit(app.exec())


if __name__ == "__main__":
    main()
