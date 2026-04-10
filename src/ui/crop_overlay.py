"""Crop overlay widget for interactive crop selection on the canvas.

Provides a draggable crop rectangle with resize handles that can be
interacted with using mouse events. Emits signals when the crop region changes.
"""

from PyQt6.QtWidgets import (
    QGraphicsItem,
    QGraphicsObject,
    QGraphicsRectItem,
    QGraphicsEllipseItem,
    QGraphicsSceneMouseEvent,
    QGraphicsSceneHoverEvent,
)
from PyQt6.QtCore import Qt, QRectF, QPointF, pyqtSignal
from PyQt6.QtGui import QPen, QBrush, QColor, QCursor


class CropOverlay(QGraphicsObject):
    """Interactive crop selection overlay with draggable handles.

        This overlay displays a rectangle on the canvas that represents
    the crop region. Users can:
        - Click and drag inside the rectangle to move it
        - Click and drag the handles to resize from that edge/corner
        - See visual feedback for the crop area vs darkened background

        The overlay is designed to work within a QGraphicsScene on top of an image.
    """

    # Signals emitted when crop region changes
    crop_rect_changed = pyqtSignal(int, int, int, int)  # x, y, width, height
    crop_rect_change_finished = pyqtSignal(int, int, int, int)  # Final position

    # Handle positions (corners and edge midpoints)
    HANDLE_NONE = -1
    HANDLE_TOP_LEFT = 0
    HANDLE_TOP = 1
    HANDLE_TOP_RIGHT = 2
    HANDLE_RIGHT = 3
    HANDLE_BOTTOM_RIGHT = 4
    HANDLE_BOTTOM = 5
    HANDLE_BOTTOM_LEFT = 6
    HANDLE_LEFT = 7
    HANDLE_CENTER = 8  # Moving the whole rect

    def __init__(self, x=0, y=0, width=100, height=100, parent=None):
        """Initialize crop overlay.

        Args:
            x: Initial X coordinate
            y: Initial Y coordinate
            width: Initial width
            height: Initial height
            parent: Parent graphics item (should be None, overlay is scene-level)
        """
        # Initialize QGraphicsObject first (it handles QObject initialization)
        super().__init__(parent)

        # Create the actual rect item as a child of this object
        self._rect_item = QGraphicsRectItem(x, y, width, height, self)

        # Visual styling
        self._rect_item.setPen(QPen(QColor("#00B884"), 2))  # Green border
        self._rect_item.setBrush(
            QBrush(QColor(0, 184, 132, 30))
        )  # Semi-transparent green fill

        # Enable interactions on the rect item
        self._rect_item.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsMovable, False)
        self._rect_item.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsSelectable, False)
        self._rect_item.setAcceptedMouseButtons(Qt.MouseButton.NoButton)

        # Enable interactions on this object
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsMovable, True)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsSelectable, True)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemSendsGeometryChanges, True)
        self.setAcceptHoverEvents(True)

        # Handle settings
        self.handle_size = 8
        self.handles: list[QGraphicsEllipseItem] = []
        self._create_handles()

        # Interaction state
        self.dragging_handle = self.HANDLE_NONE
        self.drag_start_pos = QPointF()
        self.drag_start_rect = QRectF()
        self.min_size = 10  # Minimum crop size

        # Constraints
        self.max_rect: QRectF | None = None  # Image bounds constraint

    def _create_handles(self):
        """Create resize handles at corners and edges."""
        # Remove existing handles
        for handle in self.handles:
            scene = handle.scene()
            if scene is not None:
                scene.removeItem(handle)
        self.handles = []

        # Create 8 handles (4 corners + 4 edges)
        for i in range(8):
            handle_rect = QRectF(0, 0, self.handle_size, self.handle_size)
            handle = QGraphicsEllipseItem(handle_rect, self)
            handle.setPen(QPen(QColor("#E8EAED"), 1))
            handle.setBrush(QBrush(QColor("#00B884")))
            handle.setZValue(1)  # Above the rect
            handle.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsSelectable, False)
            handle.setFlag(
                QGraphicsItem.GraphicsItemFlag.ItemIgnoresTransformations, True
            )
            self.handles.append(handle)

        self._update_handle_positions()

    def _update_handle_positions(self):
        """Update handle positions based on current rect."""
        rect = self._rect_item.rect()
        half_handle = self.handle_size / 2

        # Calculate positions
        positions = [
            QPointF(rect.left() - half_handle, rect.top() - half_handle),  # Top-left
            QPointF(rect.center().x() - half_handle, rect.top() - half_handle),  # Top
            QPointF(rect.right() - half_handle, rect.top() - half_handle),  # Top-right
            QPointF(
                rect.right() - half_handle, rect.center().y() - half_handle
            ),  # Right
            QPointF(
                rect.right() - half_handle, rect.bottom() - half_handle
            ),  # Bottom-right
            QPointF(
                rect.center().x() - half_handle, rect.bottom() - half_handle
            ),  # Bottom
            QPointF(
                rect.left() - half_handle, rect.bottom() - half_handle
            ),  # Bottom-left
            QPointF(rect.left() - half_handle, rect.center().y() - half_handle),  # Left
        ]

        for i, handle in enumerate(self.handles):
            handle.setPos(positions[i])

    def set_max_rect(self, max_rect: QRectF):
        """Set the maximum bounds for the crop overlay.

        Args:
            max_rect: QRectF representing the image bounds
        """
        self.max_rect = max_rect
        # Clamp current rect to bounds
        self._clamp_rect_to_bounds()

    def _clamp_rect_to_bounds(self):
        """Ensure crop rect stays within max_rect bounds."""
        if self.max_rect is None:
            return

        current = self._rect_item.rect()
        x = max(
            self.max_rect.left(),
            min(current.left(), self.max_rect.right() - self.min_size),
        )
        y = max(
            self.max_rect.top(),
            min(current.top(), self.max_rect.bottom() - self.min_size),
        )
        width = min(current.width(), self.max_rect.right() - x)
        height = min(current.height(), self.max_rect.bottom() - y)

        width = max(self.min_size, width)
        height = max(self.min_size, height)

        if (x, y, width, height) != (
            current.x(),
            current.y(),
            current.width(),
            current.height(),
        ):
            self._rect_item.setRect(x, y, width, height)
            self._update_handle_positions()

    def _get_handle_at_pos(self, pos: QPointF) -> int:
        """Check if position is over a handle.

        Args:
            pos: Position in item coordinates

        Returns:
            Handle index or HANDLE_NONE
        """
        for i, handle in enumerate(self.handles):
            if handle.contains(pos - handle.pos()):
                return i
        return self.HANDLE_NONE

    def hoverMoveEvent(self, event: QGraphicsSceneHoverEvent | None):
        """Update cursor based on hover position."""
        if event is None:
            return

        handle = self._get_handle_at_pos(event.pos())

        cursors = {
            self.HANDLE_TOP_LEFT: Qt.CursorShape.SizeFDiagCursor,
            self.HANDLE_TOP_RIGHT: Qt.CursorShape.SizeBDiagCursor,
            self.HANDLE_BOTTOM_RIGHT: Qt.CursorShape.SizeFDiagCursor,
            self.HANDLE_BOTTOM_LEFT: Qt.CursorShape.SizeBDiagCursor,
            self.HANDLE_TOP: Qt.CursorShape.SizeVerCursor,
            self.HANDLE_BOTTOM: Qt.CursorShape.SizeVerCursor,
            self.HANDLE_LEFT: Qt.CursorShape.SizeHorCursor,
            self.HANDLE_RIGHT: Qt.CursorShape.SizeHorCursor,
        }

        if handle in cursors:
            self.setCursor(QCursor(cursors[handle]))
        elif self._rect_item.rect().contains(event.pos()):
            self.setCursor(Qt.CursorShape.OpenHandCursor)
        else:
            self.setCursor(Qt.CursorShape.ArrowCursor)

    def mousePressEvent(self, event: QGraphicsSceneMouseEvent | None):
        """Start drag operation."""
        if event is None:
            return

        if event.button() == Qt.MouseButton.LeftButton:
            # Check if clicking a handle
            handle = self._get_handle_at_pos(event.pos())
            if handle != self.HANDLE_NONE:
                self.dragging_handle = handle
                self.drag_start_pos = event.scenePos()
                self.drag_start_rect = QRectF(self._rect_item.rect())
                event.accept()
                return
            elif self._rect_item.rect().contains(event.pos()):
                # Clicking inside - move the whole rect
                self.dragging_handle = self.HANDLE_CENTER
                self.drag_start_pos = event.scenePos()
                self.drag_start_rect = QRectF(self._rect_item.rect())
                self.setCursor(Qt.CursorShape.ClosedHandCursor)
                event.accept()
                return

        super().mousePressEvent(event)

    def mouseMoveEvent(self, event: QGraphicsSceneMouseEvent | None):
        """Handle drag operations."""
        if event is None:
            return

        if self.dragging_handle == self.HANDLE_NONE:
            super().mouseMoveEvent(event)
            return

        delta = event.scenePos() - self.drag_start_pos

        if self.dragging_handle == self.HANDLE_CENTER:
            # Moving the entire rect
            new_x = self.drag_start_rect.x() + delta.x()
            new_y = self.drag_start_rect.y() + delta.y()

            # Clamp to bounds
            if self.max_rect is not None:
                new_x = max(
                    self.max_rect.left(),
                    min(new_x, self.max_rect.right() - self.drag_start_rect.width()),
                )
                new_y = max(
                    self.max_rect.top(),
                    min(new_y, self.max_rect.bottom() - self.drag_start_rect.height()),
                )

            self._rect_item.setRect(
                new_x,
                new_y,
                self.drag_start_rect.width(),
                self.drag_start_rect.height(),
            )

        else:
            # Resizing from a handle
            new_rect = QRectF(self.drag_start_rect)

            if self.dragging_handle in (
                self.HANDLE_TOP_LEFT,
                self.HANDLE_LEFT,
                self.HANDLE_BOTTOM_LEFT,
            ):
                new_x = self.drag_start_rect.x() + delta.x()
                new_width = self.drag_start_rect.width() - delta.x()
                if new_width >= self.min_size:
                    new_rect.setX(new_x)
                    new_rect.setWidth(new_width)

            if self.dragging_handle in (
                self.HANDLE_TOP_RIGHT,
                self.HANDLE_RIGHT,
                self.HANDLE_BOTTOM_RIGHT,
            ):
                new_width = self.drag_start_rect.width() + delta.x()
                if new_width >= self.min_size:
                    new_rect.setWidth(new_width)

            if self.dragging_handle in (
                self.HANDLE_TOP_LEFT,
                self.HANDLE_TOP,
                self.HANDLE_TOP_RIGHT,
            ):
                new_y = self.drag_start_rect.y() + delta.y()
                new_height = self.drag_start_rect.height() - delta.y()
                if new_height >= self.min_size:
                    new_rect.setY(new_y)
                    new_rect.setHeight(new_height)

            if self.dragging_handle in (
                self.HANDLE_BOTTOM_LEFT,
                self.HANDLE_BOTTOM,
                self.HANDLE_BOTTOM_RIGHT,
            ):
                new_height = self.drag_start_rect.height() + delta.y()
                if new_height >= self.min_size:
                    new_rect.setHeight(new_height)

            # Clamp to bounds
            if self.max_rect is not None:
                new_rect = self._constrain_rect(new_rect)

            self._rect_item.setRect(new_rect)

        self._update_handle_positions()
        self._emit_crop_changed()
        event.accept()

    def _constrain_rect(self, rect: QRectF) -> QRectF:
        """Constrain rect to max_rect bounds."""
        if self.max_rect is None:
            return rect

        result = QRectF(rect)

        # Left edge
        if result.left() < self.max_rect.left():
            result.setLeft(self.max_rect.left())
        if result.left() > self.max_rect.right() - self.min_size:
            result.setLeft(self.max_rect.right() - self.min_size)

        # Top edge
        if result.top() < self.max_rect.top():
            result.setTop(self.max_rect.top())
        if result.top() > self.max_rect.bottom() - self.min_size:
            result.setTop(self.max_rect.bottom() - self.min_size)

        # Right edge
        if result.right() > self.max_rect.right():
            result.setRight(self.max_rect.right())

        # Bottom edge
        if result.bottom() > self.max_rect.bottom():
            result.setBottom(self.max_rect.bottom())

        return result

    def mouseReleaseEvent(self, event: QGraphicsSceneMouseEvent | None):
        """End drag operation."""
        if event is None:
            return

        if event.button() == Qt.MouseButton.LeftButton:
            if self.dragging_handle != self.HANDLE_NONE:
                self.dragging_handle = self.HANDLE_NONE
                self._emit_crop_finished()
                self.setCursor(Qt.CursorShape.OpenHandCursor)
                event.accept()
                return

        super().mouseReleaseEvent(event)

    def _emit_crop_changed(self):
        """Emit signal with current crop rect coordinates."""
        rect = self._rect_item.rect()
        self.crop_rect_changed.emit(
            int(rect.x()), int(rect.y()), int(rect.width()), int(rect.height())
        )

    def _emit_crop_finished(self):
        """Emit signal when drag operation finishes."""
        rect = self._rect_item.rect()
        self.crop_rect_change_finished.emit(
            int(rect.x()), int(rect.y()), int(rect.width()), int(rect.height())
        )

    def set_crop_rect(self, x: int, y: int, width: int, height: int):
        """Set the crop rectangle programmatically.

        Args:
            x: X coordinate
            y: Y coordinate
            width: Width
            height: Height
        """
        self._rect_item.setRect(x, y, width, height)
        self._update_handle_positions()

    def get_crop_rect(self) -> tuple[int, int, int, int]:
        """Get current crop rectangle coordinates.

        Returns:
            Tuple of (x, y, width, height)
        """
        rect = self._rect_item.rect()
        return (int(rect.x()), int(rect.y()), int(rect.width()), int(rect.height()))

    def show(self):
        """Show the overlay and handles."""
        self.setVisible(True)
        self._rect_item.setVisible(True)
        for handle in self.handles:
            handle.setVisible(True)

    def hide(self):
        """Hide the overlay and handles."""
        self.setVisible(False)
        self._rect_item.setVisible(False)
        for handle in self.handles:
            handle.setVisible(False)

    def boundingRect(self):
        """Return the bounding rect of the overlay (required for QGraphicsObject)."""
        return self._rect_item.boundingRect()
