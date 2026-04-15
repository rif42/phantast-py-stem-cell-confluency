import os
import logging
from PyQt6.QtWidgets import QGraphicsView, QGraphicsScene, QGraphicsPixmapItem
from PyQt6.QtCore import Qt, QPointF, pyqtSignal, QRectF
from PyQt6.QtGui import QPixmap, QWheelEvent, QMouseEvent

from src.services.measurement_service import MeasurementService
from src.ui.crop_overlay import CropOverlay
from src.ui.ruler_overlay import RulerOverlay


logger = logging.getLogger(__name__)


class ImageCanvas(QGraphicsView):
    zoom_changed = pyqtSignal(int)
    crop_rect_changed = pyqtSignal(int, int, int, int)  # x, y, width, height
    crop_rect_change_finished = pyqtSignal(int, int, int, int)  # Final position
    ruler_measurement_changed = pyqtSignal(int)
    ruler_measurement_finished = pyqtSignal(int)

    def __init__(self, parent=None):
        super().__init__(parent)

        # Setup Scene
        self.graphics_scene = QGraphicsScene(self)
        self.setScene(self.graphics_scene)

        # UI Configuration
        self.setRenderHint(self.renderHints().Antialiasing, True)
        self.setRenderHint(self.renderHints().SmoothPixmapTransform, True)
        self.setDragMode(QGraphicsView.DragMode.NoDrag)
        self.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setVerticalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setStyleSheet("background-color: transparent; border: none;")

        # State
        self.pixmap_item = QGraphicsPixmapItem()
        self.pixmap_item.setZValue(0)
        self.graphics_scene.addItem(self.pixmap_item)

        self.overlay_item = QGraphicsPixmapItem()
        self.overlay_item.setZValue(10)
        self.overlay_item.setAcceptedMouseButtons(Qt.MouseButton.NoButton)
        self.graphics_scene.addItem(self.overlay_item)
        self.overlay_item.hide()

        self.zoom_factor = 1.15
        self.current_scale = 1.0

        self.pan_active = False
        self._is_panning = False
        self._pan_start_pos = QPointF()
        self._tool_state = "none"
        self._ruler_drag_active = False
        self._ruler_drag_start = QPointF()

        # Crop overlay (hidden by default)
        self.crop_overlay = CropOverlay()
        self.crop_overlay.setZValue(20)  # Above everything else
        self.crop_overlay.hide()
        self.crop_overlay.crop_rect_changed.connect(self.crop_rect_changed.emit)
        self.crop_overlay.crop_rect_change_finished.connect(
            self.crop_rect_change_finished.emit
        )

        self.ruler_overlay = RulerOverlay()
        self.graphics_scene.addItem(self.ruler_overlay)

    def _has_loaded_image(self) -> bool:
        return not self.pixmap_item.pixmap().isNull()

    def _set_tool_state(self, tool: str):
        self._tool_state = tool
        self.pan_active = tool == "pan"

    def _hide_crop_overlay(self):
        if self.crop_overlay.isVisible():
            self.crop_overlay.hide()

    def clear_ruler_measurement(self):
        """Clear any ruler measurement and deactivate ruler mode."""
        self._ruler_drag_active = False
        self._ruler_drag_start = QPointF()
        self.ruler_overlay.clear_measurement()
        if self._tool_state == "ruler":
            self._set_tool_state("none")
        if (
            not self.crop_overlay.isVisible()
            and not self._is_panning
            and not self.pan_active
        ):
            self.setCursor(Qt.CursorShape.ArrowCursor)

    def is_ruler_mode_active(self) -> bool:
        return self._tool_state == "ruler"

    def set_ruler_mode(self, enabled: bool):
        """Enable or disable ruler mode."""
        if enabled:
            if not self._has_loaded_image():
                self.clear_ruler_measurement()
                return

            self._hide_crop_overlay()
            self._is_panning = False
            self._set_tool_state("ruler")
            self.setCursor(Qt.CursorShape.CrossCursor)
            return

        self.clear_ruler_measurement()
        if not self.crop_overlay.isVisible() and not self._is_panning:
            self.setCursor(Qt.CursorShape.ArrowCursor)

    def load_image(self, file_path: str):
        """Loads an image into the canvas."""
        self.clear_ruler_measurement()
        self._is_panning = False

        if not os.path.exists(file_path):
            return False

        pixmap = QPixmap(file_path)
        if pixmap.isNull():
            return False

        self.pixmap_item.setPixmap(pixmap)
        self.clear_overlay()
        self.ruler_overlay.set_bounds(QRectF(0, 0, pixmap.width(), pixmap.height()))
        self.graphics_scene.setSceneRect(self.pixmap_item.boundingRect())

        # Reset to 100% zoom (1.0 scale) instead of fitting to view
        self.resetTransform()
        self.current_scale = 1.0
        self.zoom_changed.emit(self.get_current_zoom_percentage())
        return True

    def set_overlay_image(self, image_path: str) -> bool:
        """Load and set overlay image. Returns True on success."""
        pixmap = QPixmap(image_path)
        if pixmap.isNull():
            return False

        base_pixmap = self.pixmap_item.pixmap()
        if not base_pixmap.isNull():
            if (
                pixmap.width() != base_pixmap.width()
                or pixmap.height() != base_pixmap.height()
            ):
                logger.warning(
                    "Overlay size %sx%s doesn't match base %sx%s",
                    pixmap.width(),
                    pixmap.height(),
                    base_pixmap.width(),
                    base_pixmap.height(),
                )

        self.overlay_item.setPos(self.pixmap_item.pos())
        self.overlay_item.setPixmap(pixmap)
        return True

    def show_overlay(self, visible: bool):
        """Show or hide the overlay."""
        if visible:
            self.overlay_item.show()
        else:
            self.overlay_item.hide()

    def has_overlay(self) -> bool:
        """Check if an overlay image is set."""
        return not self.overlay_item.pixmap().isNull()

    def clear_overlay(self):
        """Remove the overlay image."""
        self.overlay_item.setPixmap(QPixmap())
        self.overlay_item.hide()

    def set_pan_mode(self, active: bool):
        """Toggles panning mode on or off."""
        if active:
            self.clear_ruler_measurement()
            self._hide_crop_overlay()
            self._set_tool_state("pan")
            self.setCursor(Qt.CursorShape.OpenHandCursor)
            return

        self.pan_active = active
        if self._tool_state == "pan":
            self._set_tool_state("none")
        self._is_panning = False
        if not self.crop_overlay.isVisible():
            self.setCursor(Qt.CursorShape.ArrowCursor)

    def zoom_in(self):
        self.scale_view(self.zoom_factor)

    def zoom_out(self):
        self.scale_view(1 / self.zoom_factor)

    def scale_view(self, factor):
        """Scales the view by a given factor."""
        # Optional: Add boundary limits here (e.g. 0.1 to 10.0)
        self.scale(factor, factor)
        self.current_scale = self.transform().m11()
        self.zoom_changed.emit(self.get_current_zoom_percentage())

    def get_current_zoom_percentage(self) -> int:
        """Returns the zoom percentage as an integer."""
        # This is an approximation relative to original image size
        # A more robust approach would compare viewport size to scene rect
        return int(self.current_scale * 100)

    def set_crop_mode(
        self, enabled: bool, rect: tuple[int, int, int, int] | None = None
    ):
        """Enable or disable crop selection mode.

        Args:
            enabled: True to show crop overlay, False to hide
            rect: Optional (x, y, width, height) tuple for initial crop rect.
                  If None and enabled, creates a default crop rect at center.
        """
        if enabled:
            self.clear_ruler_measurement()
            self._is_panning = False
            if self._tool_state == "pan":
                self._set_tool_state("none")

            # Add to scene if not already added
            if self.crop_overlay.scene() is None:
                self.graphics_scene.addItem(self.crop_overlay)

            # Set max bounds to image size
            pixmap = self.pixmap_item.pixmap()
            if not pixmap.isNull():
                self.crop_overlay.set_max_rect(
                    QRectF(0, 0, pixmap.width(), pixmap.height())
                )

                # Set initial rect
                if rect:
                    x, y, w, h = rect
                    # Convert 0 values to reasonable defaults
                    if w == 0:
                        w = pixmap.width() - x
                    if h == 0:
                        h = pixmap.height() - y
                    self.crop_overlay.set_crop_rect(x, y, w, h)
                else:
                    # Default: center at 80% of image size
                    default_w = int(pixmap.width() * 0.8)
                    default_h = int(pixmap.height() * 0.8)
                    default_x = (pixmap.width() - default_w) // 2
                    default_y = (pixmap.height() - default_h) // 2
                    self.crop_overlay.set_crop_rect(
                        default_x, default_y, default_w, default_h
                    )

            self.crop_overlay.show()
            self._set_tool_state("crop")
        else:
            self.crop_overlay.hide()
            if self._tool_state == "crop":
                self._set_tool_state("none")

    def get_crop_rect(self) -> tuple[int, int, int, int] | None:
        """Get current crop rectangle coordinates.

        Returns:
            Tuple of (x, y, width, height) or None if crop overlay not visible
        """
        if self.crop_overlay.isVisible():
            return self.crop_overlay.get_crop_rect()
        return None

    def update_crop_rect(self, x: int, y: int, width: int, height: int):
        """Update crop rectangle programmatically.

        Args:
            x: X coordinate
            y: Y coordinate
            width: Width
            height: Height
        """
        if self.crop_overlay.isVisible():
            self.crop_overlay.set_crop_rect(x, y, width, height)

    def _image_bounds(self) -> QRectF:
        pixmap = self.pixmap_item.pixmap()
        if pixmap.isNull():
            return QRectF()
        return QRectF(0, 0, pixmap.width(), pixmap.height())

    def _clamp_scene_point_to_image(self, scene_point: QPointF) -> QPointF:
        bounds = self._image_bounds()
        if bounds.isNull():
            return QPointF(scene_point)

        return QPointF(
            min(max(scene_point.x(), bounds.left()), bounds.right()),
            min(max(scene_point.y(), bounds.top()), bounds.bottom()),
        )

    def _rounded_measurement_pixels(
        self, start: QPointF, end: QPointF
    ) -> tuple[float, int, str]:
        distance = MeasurementService.pixel_distance(
            (start.x(), start.y()),
            (end.x(), end.y()),
        )
        label = MeasurementService.format_pixels(distance)
        rounded_pixels = int(label.split()[0])
        return distance, rounded_pixels, label

    def _ruler_drag_points(self, scene_end: QPointF) -> tuple[QPointF, QPointF]:
        return (
            self._clamp_scene_point_to_image(self._ruler_drag_start),
            self._clamp_scene_point_to_image(scene_end),
        )

    def _start_ruler_drag(self, scene_start: QPointF):
        self._ruler_drag_active = True
        self._ruler_drag_start = self._clamp_scene_point_to_image(scene_start)
        self._clear_transient_ruler_overlay()

    def _clear_transient_ruler_overlay(self):
        self.ruler_overlay.clear_measurement()

    def _update_ruler_drag(self, scene_end: QPointF):
        start_point, end_point = self._ruler_drag_points(scene_end)
        _, rounded_pixels, label = self._rounded_measurement_pixels(
            start_point, end_point
        )
        self.ruler_overlay.update_measurement(start_point, end_point, label)
        self.ruler_measurement_changed.emit(rounded_pixels)

    def _finish_ruler_drag(self, scene_end: QPointF):
        start_point, end_point = self._ruler_drag_points(scene_end)
        distance, rounded_pixels, _ = self._rounded_measurement_pixels(
            start_point, end_point
        )

        self._ruler_drag_active = False
        self._ruler_drag_start = QPointF()

        if distance >= 1.0:
            self.ruler_measurement_finished.emit(rounded_pixels)

        self._clear_transient_ruler_overlay()

    # --- Event Overrides for Interaction ---

    def wheelEvent(self, event: QWheelEvent | None):
        """Handles zooming with the mouse wheel."""
        if event is None:
            return

        # Calculate cursor position in scene coords before zoom
        mouse_pos = event.position()
        scene_pos_before = self.mapToScene(mouse_pos.toPoint())

        if event.angleDelta().y() > 0:
            self.zoom_in()
        else:
            self.zoom_out()

        # Re-center accurately on mouse cursor
        scene_pos_after = self.mapToScene(mouse_pos.toPoint())
        delta = scene_pos_after - scene_pos_before

        self.translate(delta.x(), delta.y())

    def mousePressEvent(self, event: QMouseEvent | None):
        if event is None:
            return

        if (
            self.is_ruler_mode_active()
            and self._has_loaded_image()
            and event.button() == Qt.MouseButton.LeftButton
        ):
            self._start_ruler_drag(self.mapToScene(event.position().toPoint()))
            event.accept()
            return

        if self.pan_active and event.button() == Qt.MouseButton.LeftButton:
            self._is_panning = True
            self._pan_start_pos = event.position()
            self.setCursor(Qt.CursorShape.ClosedHandCursor)
            event.accept()
        else:
            super().mousePressEvent(event)

    def mouseMoveEvent(self, event: QMouseEvent | None):
        if event is None:
            return

        if self._ruler_drag_active:
            self._update_ruler_drag(self.mapToScene(event.position().toPoint()))
            event.accept()
            return

        if self._is_panning:
            delta = event.position() - self._pan_start_pos

            # Translate the view (we use horizontal/vertical scrollbars under the hood)
            h_bar = self.horizontalScrollBar()
            v_bar = self.verticalScrollBar()

            if h_bar is not None and v_bar is not None:
                h_bar.setValue(int(h_bar.value() - delta.x()))
                v_bar.setValue(int(v_bar.value() - delta.y()))

            self._pan_start_pos = event.position()
            event.accept()
        else:
            super().mouseMoveEvent(event)

    def mouseReleaseEvent(self, event: QMouseEvent | None):
        if event is None:
            return

        if self._ruler_drag_active and event.button() == Qt.MouseButton.LeftButton:
            self._finish_ruler_drag(self.mapToScene(event.position().toPoint()))
            event.accept()
            return

        if self._is_panning:
            self._is_panning = False
            self.setCursor(Qt.CursorShape.OpenHandCursor)
            event.accept()
        else:
            super().mouseReleaseEvent(event)
