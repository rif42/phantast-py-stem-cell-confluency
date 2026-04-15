"""Integration tests for MainWindow ruler toolbar wiring."""

import sys
from pathlib import Path

import pytest
from PyQt6.QtGui import QColor, QImage
from PyQt6.QtWidgets import QApplication

sys.path.append(str(Path(__file__).resolve().parents[1]))

from src.ui.main_window import MainWindow


@pytest.fixture(scope="session")
def qapp():
    """Create QApplication for MainWindow integration tests."""
    app = QApplication.instance()
    if app is None:
        app = QApplication([])
    yield app


def _create_test_image(tmp_path: Path, width: int = 64, height: int = 48) -> Path:
    image = QImage(width, height, QImage.Format.Format_ARGB32)
    image.fill(QColor("#ffffff"))
    path = tmp_path / "test-image.png"
    assert image.save(str(path))
    return path


def _load_window_with_image(tmp_path: Path) -> MainWindow:
    window = MainWindow()
    image_path = _create_test_image(tmp_path)
    assert window.image_canvas.load_image(str(image_path))
    window.current_image_path = str(image_path)
    window._update_empty_state()
    return window


def test_ruler_toolbar_button_toggles_canvas_mode(qapp, tmp_path):
    window = _load_window_with_image(tmp_path)

    assert window.btn_measure.isCheckable()
    assert not window.btn_measure.isChecked()
    assert not window.image_canvas.is_ruler_mode_active()

    window.btn_measure.click()

    assert window.btn_measure.isChecked()
    assert window.btn_measure.objectName() == "toolBtnActive"
    assert window.btn_pan.objectName() == "toolBtn"
    assert not window.btn_pan.isChecked()
    assert window.image_canvas.is_ruler_mode_active()

    window.btn_measure.click()

    assert not window.btn_measure.isChecked()
    assert window.btn_measure.objectName() == "toolBtn"
    assert not window.image_canvas.is_ruler_mode_active()
    window.close()


def test_crop_selection_clears_ruler_before_enabling_crop(qapp, tmp_path):
    window = _load_window_with_image(tmp_path)

    window.btn_measure.click()
    assert window.image_canvas.is_ruler_mode_active()

    window.handle_node_selected(
        {
            "id": "crop-node-1",
            "type": "crop",
            "parameters": {"x": 1, "y": 2, "width": 3, "height": 4},
        }
    )

    assert not window.btn_measure.isChecked()
    assert window.btn_measure.objectName() == "toolBtn"
    assert not window.image_canvas.is_ruler_mode_active()
    assert window.image_canvas.crop_overlay.isVisible()
    window.close()


def test_ruler_measurement_finished_updates_status_label(qapp, tmp_path):
    window = _load_window_with_image(tmp_path)

    window.image_canvas.ruler_measurement_finished.emit(37)

    assert window.status_label.text() == "Measured: 37 px"
    window.close()


def test_input_deletion_clears_ruler_state(qapp, tmp_path):
    window = _load_window_with_image(tmp_path)

    window.btn_measure.click()
    assert window.image_canvas.is_ruler_mode_active()

    window._reset_for_input_deletion()

    assert not window.btn_measure.isChecked()
    assert window.btn_measure.objectName() == "toolBtn"
    assert not window.image_canvas.is_ruler_mode_active()
    window.close()
