"""Focused tests for the passive ruler overlay and canvas tool state."""

import pytest
from PyQt6.QtCore import QEvent, QPointF, QRectF, Qt
from PyQt6.QtGui import QColor, QImage, QMouseEvent
from PyQt6.QtWidgets import QApplication, QGraphicsItem, QGraphicsScene

from src.ui.image_canvas import ImageCanvas
from src.ui.ruler_overlay import RulerOverlay


SCENE_REFS = []


@pytest.fixture(scope="session")
def qapp():
    """Create QApplication for graphics-item tests."""
    app = QApplication.instance()
    if app is None:
        app = QApplication([])
    yield app


@pytest.fixture
def overlay(qapp):
    """Create a ruler overlay attached to a graphics scene."""
    scene = QGraphicsScene()
    item = RulerOverlay()
    scene.addItem(item)
    SCENE_REFS.append(scene)
    return item


class TestRulerOverlay:
    def test_ruler_overlay_starts_empty_and_hidden(self, overlay):
        assert not overlay.has_measurement()
        assert not overlay.isVisible()

    def test_ruler_overlay_update_measurement_clamps_endpoints_and_shows(self, overlay):
        overlay.set_bounds(QRectF(0, 0, 100, 80))

        overlay.update_measurement(
            QPointF(-10, -5),
            QPointF(120, 90),
            "142 px",
        )

        line = overlay._line_item.line()
        assert line.p1() == QPointF(0, 0)
        assert line.p2() == QPointF(100, 80)
        assert overlay._label_item.text() == "142 px"
        assert overlay.has_measurement()
        assert overlay.isVisible()

    def test_ruler_overlay_label_ignores_view_transformations(self, overlay):
        assert bool(
            overlay._label_item.flags()
            & QGraphicsItem.GraphicsItemFlag.ItemIgnoresTransformations
        )

    def test_ruler_overlay_clear_measurement_hides_overlay(self, overlay):
        overlay.set_bounds(QRectF(0, 0, 50, 50))
        overlay.update_measurement(QPointF(10, 10), QPointF(20, 20), "14 px")

        overlay.clear_measurement()

        assert not overlay.has_measurement()
        assert not overlay.isVisible()


@pytest.fixture
def canvas(qapp):
    widget = ImageCanvas()
    widget.show()
    yield widget
    widget.close()
    widget.deleteLater()


def _create_test_image(tmp_path, width=32, height=24, name="test-image.png"):
    image = QImage(width, height, QImage.Format.Format_ARGB32)
    image.fill(QColor("#ffffff"))
    path = tmp_path / name
    assert image.save(str(path))
    return path


def _viewport_point_for_scene(canvas: ImageCanvas, x: float, y: float):
    return canvas.viewportTransform().map(QPointF(x, y))


def _send_fractional_mouse_event(
    widget,
    event_type: QEvent.Type,
    position: QPointF,
    *,
    button: Qt.MouseButton,
    buttons: Qt.MouseButton,
):
    global_pos = widget.mapToGlobal(position.toPoint())
    event = QMouseEvent(
        event_type,
        position,
        QPointF(global_pos),
        button,
        buttons,
        Qt.KeyboardModifier.NoModifier,
    )
    QApplication.sendEvent(widget, event)


def _drag_ruler(canvas: ImageCanvas, start: QPointF, end: QPointF):
    viewport = canvas.viewport()
    start_pos = _viewport_point_for_scene(canvas, start.x(), start.y())
    end_pos = _viewport_point_for_scene(canvas, end.x(), end.y())

    _send_fractional_mouse_event(
        viewport,
        QEvent.Type.MouseButtonPress,
        start_pos,
        button=Qt.MouseButton.LeftButton,
        buttons=Qt.MouseButton.LeftButton,
    )
    _send_fractional_mouse_event(
        viewport,
        QEvent.Type.MouseMove,
        end_pos,
        button=Qt.MouseButton.NoButton,
        buttons=Qt.MouseButton.LeftButton,
    )
    _send_fractional_mouse_event(
        viewport,
        QEvent.Type.MouseButtonRelease,
        end_pos,
        button=Qt.MouseButton.LeftButton,
        buttons=Qt.MouseButton.NoButton,
    )


def _scene_item_count(canvas: ImageCanvas) -> int:
    return len(canvas.graphics_scene.items())


class TestImageCanvasRulerState:
    def test_toggle_ruler_mode_with_loaded_image(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path)

        assert canvas.load_image(str(image_path))
        assert not canvas.is_ruler_mode_active()

        canvas.set_ruler_mode(True)

        assert canvas.is_ruler_mode_active()

        canvas.set_ruler_mode(False)

        assert not canvas.is_ruler_mode_active()

    def test_ruler_mode_ignored_without_image(self, canvas):
        assert not canvas.is_ruler_mode_active()

        canvas.set_ruler_mode(True)

        assert not canvas.is_ruler_mode_active()

    def test_ruler_crop_and_pan_are_mutually_exclusive(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path)
        assert canvas.load_image(str(image_path))

        canvas.set_ruler_mode(True)
        assert canvas.is_ruler_mode_active()

        canvas.set_crop_mode(True)
        assert not canvas.is_ruler_mode_active()
        assert canvas.crop_overlay.isVisible()

        canvas.set_ruler_mode(True)
        assert canvas.is_ruler_mode_active()

        canvas.set_pan_mode(True)
        assert not canvas.is_ruler_mode_active()
        assert canvas.pan_active is True

        canvas.set_pan_mode(False)
        assert canvas.pan_active is False


class TestImageCanvasRulerInteractions:
    def test_measure_distance_pixels(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path, width=40, height=30)
        assert canvas.load_image(str(image_path))
        canvas.set_ruler_mode(True)

        changed_values = []
        finished_values = []
        canvas.ruler_measurement_changed.connect(changed_values.append)
        canvas.ruler_measurement_finished.connect(finished_values.append)

        viewport = canvas.viewport()
        start_pos = _viewport_point_for_scene(canvas, 2.0, 3.0)
        end_pos = _viewport_point_for_scene(canvas, 14.0, 19.0)

        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseButtonPress,
            start_pos,
            button=Qt.MouseButton.LeftButton,
            buttons=Qt.MouseButton.LeftButton,
        )
        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseMove,
            end_pos,
            button=Qt.MouseButton.NoButton,
            buttons=Qt.MouseButton.LeftButton,
        )

        assert changed_values
        assert changed_values[-1] == 20
        assert canvas.ruler_overlay.has_measurement()
        assert canvas.ruler_overlay.isVisible()

        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseButtonRelease,
            end_pos,
            button=Qt.MouseButton.LeftButton,
            buttons=Qt.MouseButton.NoButton,
        )

        assert changed_values[-1] == 20
        assert finished_values == [20]
        assert not canvas.ruler_overlay.has_measurement()
        assert not canvas.ruler_overlay.isVisible()

    def test_zoom_does_not_change_pixel_distance(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path, width=40, height=30)
        assert canvas.load_image(str(image_path))
        canvas.set_ruler_mode(True)
        canvas.zoom_in()
        canvas.zoom_in()

        changed_values = []
        finished_values = []
        canvas.ruler_measurement_changed.connect(changed_values.append)
        canvas.ruler_measurement_finished.connect(finished_values.append)

        _drag_ruler(canvas, QPointF(5.0, 4.0), QPointF(17.0, 20.0))

        assert changed_values
        assert changed_values[-1] == 20
        assert finished_values == [20]
        assert not canvas.ruler_overlay.has_measurement()

    def test_cancelled_short_drag(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path, width=40, height=30)
        assert canvas.load_image(str(image_path))
        canvas.set_ruler_mode(True)
        canvas.zoom_in()
        canvas.zoom_in()

        changed_values = []
        finished_values = []
        canvas.ruler_measurement_changed.connect(changed_values.append)
        canvas.ruler_measurement_finished.connect(finished_values.append)

        viewport = canvas.viewport()
        start_pos = _viewport_point_for_scene(canvas, 10.2, 10.2)
        end_pos = start_pos + QPointF(1.0, 0.0)

        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseButtonPress,
            start_pos,
            button=Qt.MouseButton.LeftButton,
            buttons=Qt.MouseButton.LeftButton,
        )
        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseMove,
            end_pos,
            button=Qt.MouseButton.NoButton,
            buttons=Qt.MouseButton.LeftButton,
        )
        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseButtonRelease,
            end_pos,
            button=Qt.MouseButton.LeftButton,
            buttons=Qt.MouseButton.NoButton,
        )

        assert changed_values
        assert changed_values[-1] == 1
        assert finished_values == []
        assert not canvas.ruler_overlay.has_measurement()
        assert not canvas.ruler_overlay.isVisible()

    def test_repeated_measurements_keep_overlay_clean(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path, width=40, height=30)
        assert canvas.load_image(str(image_path))
        canvas.set_ruler_mode(True)

        finished_values = []
        canvas.ruler_measurement_finished.connect(finished_values.append)

        initial_scene_items = _scene_item_count(canvas)

        _drag_ruler(canvas, QPointF(2.0, 3.0), QPointF(14.0, 19.0))
        assert finished_values == [20]
        assert not canvas.ruler_overlay.has_measurement()
        assert not canvas.ruler_overlay.isVisible()
        assert _scene_item_count(canvas) == initial_scene_items

        _drag_ruler(canvas, QPointF(6.0, 8.0), QPointF(18.0, 24.0))
        assert finished_values == [20, 20]
        assert not canvas.ruler_overlay.has_measurement()
        assert not canvas.ruler_overlay.isVisible()
        assert _scene_item_count(canvas) == initial_scene_items

    def test_reverse_drag_matches_forward_drag(self, canvas, tmp_path):
        image_path = _create_test_image(tmp_path, width=40, height=30)
        assert canvas.load_image(str(image_path))
        canvas.set_ruler_mode(True)

        finished_values = []
        canvas.ruler_measurement_finished.connect(finished_values.append)
        _drag_ruler(canvas, QPointF(4.0, 5.0), QPointF(16.0, 21.0))

        assert finished_values == [20]

        finished_values.clear()
        _drag_ruler(canvas, QPointF(16.0, 21.0), QPointF(4.0, 5.0))

        assert finished_values == [20]

    def test_cleanup_on_load_image_clears_active_transient_ruler_state(
        self, canvas, tmp_path
    ):
        image_path_one = _create_test_image(
            tmp_path,
            width=40,
            height=30,
            name="test-image-one.png",
        )
        image_path_two = _create_test_image(
            tmp_path,
            width=24,
            height=18,
            name="test-image-two.png",
        )

        assert canvas.load_image(str(image_path_one))
        canvas.set_ruler_mode(True)

        viewport = canvas.viewport()
        start_pos = _viewport_point_for_scene(canvas, 6.0, 7.0)
        move_pos = _viewport_point_for_scene(canvas, 20.0, 23.0)

        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseButtonPress,
            start_pos,
            button=Qt.MouseButton.LeftButton,
            buttons=Qt.MouseButton.LeftButton,
        )
        _send_fractional_mouse_event(
            viewport,
            QEvent.Type.MouseMove,
            move_pos,
            button=Qt.MouseButton.NoButton,
            buttons=Qt.MouseButton.LeftButton,
        )

        assert canvas._ruler_drag_active
        assert canvas.ruler_overlay.has_measurement()
        assert canvas.ruler_overlay.isVisible()

        assert canvas.load_image(str(image_path_two))

        assert not canvas._ruler_drag_active
        assert not canvas.ruler_overlay.has_measurement()
        assert not canvas.ruler_overlay.isVisible()
        assert not canvas.is_ruler_mode_active()

    def test_no_image_reset_safety_after_attempted_ruler_use(self, canvas):
        assert not canvas.load_image("missing-file.png")

        canvas.set_ruler_mode(True)
        canvas.clear_ruler_measurement()
        canvas.set_ruler_mode(False)

        assert not canvas.is_ruler_mode_active()
        assert not canvas._ruler_drag_active
        assert not canvas.ruler_overlay.has_measurement()
        assert not canvas.ruler_overlay.isVisible()
