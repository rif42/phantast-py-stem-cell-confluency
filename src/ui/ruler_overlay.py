"""Passive scene-level ruler overlay for the image canvas."""

from __future__ import annotations

from PyQt6.QtCore import QPointF, QRectF, Qt
from PyQt6.QtGui import QColor, QPen, QPainter
from PyQt6.QtWidgets import (
    QGraphicsItem,
    QGraphicsLineItem,
    QGraphicsObject,
    QGraphicsSimpleTextItem,
)


class RulerOverlay(QGraphicsObject):
    """Passive overlay that renders a measurement line and label."""

    def __init__(self, parent=None):
        super().__init__(parent)

        self._line_item = QGraphicsLineItem(self)
        self._line_item.setPen(QPen(QColor("#00B884"), 2))
        self._line_item.setAcceptedMouseButtons(Qt.MouseButton.NoButton)
        self._line_item.setZValue(1)

        self._label_item = QGraphicsSimpleTextItem(self)
        self._label_item.setBrush(QColor("#E8EAED"))
        self._label_item.setAcceptedMouseButtons(Qt.MouseButton.NoButton)
        self._label_item.setFlag(
            QGraphicsItem.GraphicsItemFlag.ItemIgnoresTransformations, True
        )
        self._label_item.setZValue(2)

        self.setAcceptedMouseButtons(Qt.MouseButton.NoButton)
        self.setZValue(30)
        self.hide()

        self._bounds = QRectF()
        self._has_measurement = False
        self._measurement_start = QPointF()
        self._measurement_end = QPointF()
        self._measurement_text = ""
        self._bounding_rect = QRectF()

    def paint(self, painter: QPainter | None, option, widget=None):
        """No direct painting; child items render the overlay."""

    def boundingRect(self) -> QRectF:
        return QRectF(self._bounding_rect)

    def set_bounds(self, bounds: QRectF):
        """Set the image-space bounds for clamping endpoints."""
        self._bounds = QRectF(bounds).normalized()
        if self._has_measurement:
            self._apply_measurement(
                self._measurement_start, self._measurement_end, self._measurement_text
            )

    def update_measurement(self, start: QPointF, end: QPointF, text: str):
        """Show a new measurement line and label."""
        self._measurement_text = text
        self._has_measurement = True
        self._apply_measurement(start, end, text)
        self.show()

    def clear_measurement(self):
        """Hide the measurement overlay and reset its state."""
        self._has_measurement = False
        self._measurement_start = QPointF()
        self._measurement_end = QPointF()
        self._measurement_text = ""
        self._line_item.setLine(0, 0, 0, 0)
        self._label_item.setText("")
        self._bounding_rect = QRectF()
        self.hide()

    def has_measurement(self) -> bool:
        return self._has_measurement

    def _apply_measurement(self, start: QPointF, end: QPointF, text: str):
        start_point = self._clamp_point(start)
        end_point = self._clamp_point(end)

        self._measurement_start = start_point
        self._measurement_end = end_point
        self._measurement_text = text

        self.prepareGeometryChange()
        self._line_item.setLine(
            start_point.x(), start_point.y(), end_point.x(), end_point.y()
        )
        self._label_item.setText(text)

        midpoint = QPointF(
            (start_point.x() + end_point.x()) / 2.0,
            (start_point.y() + end_point.y()) / 2.0,
        )
        label_rect = self._label_item.boundingRect()
        self._label_item.setPos(
            midpoint.x() + 8.0, midpoint.y() - label_rect.height() - 4.0
        )

        self._bounding_rect = self._compute_bounding_rect()

    def _clamp_point(self, point: QPointF) -> QPointF:
        if self._bounds.isNull():
            return QPointF(point)

        return QPointF(
            min(max(point.x(), self._bounds.left()), self._bounds.right()),
            min(max(point.y(), self._bounds.top()), self._bounds.bottom()),
        )

    def _compute_bounding_rect(self) -> QRectF:
        line_rect = self._line_item.boundingRect()
        label_rect = self._label_item.boundingRect().translated(self._label_item.pos())
        return line_rect.united(label_rect).adjusted(-4.0, -4.0, 4.0, 4.0)
