"""Tests for MeasurementService pixel utilities."""

import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[2]))

from src.services.measurement_service import MeasurementService


def test_pixel_distance_3_4_5_triangle():
    assert MeasurementService.pixel_distance((0, 0), (3, 4)) == 5.0


def test_pixel_distance_is_symmetric():
    forward = MeasurementService.pixel_distance((10, 20), (4, 8))
    reverse = MeasurementService.pixel_distance((4, 8), (10, 20))

    assert forward == reverse


def test_pixel_distance_same_point_is_zero():
    assert MeasurementService.pixel_distance((7, 7), (7, 7)) == 0.0


def test_pixel_distance_large_values():
    assert (
        MeasurementService.pixel_distance((0, 0), (3_000_000, 4_000_000)) == 5_000_000.0
    )


def test_format_pixels_rounds_down_below_half():
    assert MeasurementService.format_pixels(5.49) == "5 px"


def test_format_pixels_rounds_half_up():
    assert MeasurementService.format_pixels(5.5) == "6 px"


def test_format_pixels_zero():
    assert MeasurementService.format_pixels(0.0) == "0 px"
