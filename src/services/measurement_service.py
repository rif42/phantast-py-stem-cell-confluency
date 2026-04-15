"""Pure helpers for pixel-distance measurement formatting."""

from decimal import Decimal, ROUND_HALF_UP
from math import hypot
from typing import Tuple


class MeasurementService:
    """Service for pixel distance and display formatting."""

    @staticmethod
    def pixel_distance(
        start_xy: Tuple[float, float], end_xy: Tuple[float, float]
    ) -> float:
        """Return Euclidean distance between two points in pixels."""
        dx = end_xy[0] - start_xy[0]
        dy = end_xy[1] - start_xy[1]
        return float(hypot(dx, dy))

    @staticmethod
    def format_pixels(distance: float) -> str:
        """Format a pixel distance as a rounded whole-pixel string."""
        rounded = Decimal(str(distance)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        return f"{int(rounded)} px"
