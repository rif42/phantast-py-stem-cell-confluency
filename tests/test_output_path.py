"""Tests for ImageService output path generation utility."""

import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from src.services.image_service import ImageService


def test_generate_output_path_standard_filename(tmp_path):
    """Standard file gets _processed suffix and keeps extension."""
    input_path = tmp_path / "image.jpg"
    expected = tmp_path / "image_processed.jpg"

    output_path = ImageService.generate_output_path(str(input_path))

    assert output_path == str(expected.resolve())


def test_generate_output_path_already_processed_suffix(tmp_path):
    """Existing _processed suffix is preserved (not incremented)."""
    input_path = tmp_path / "image_processed.jpg"
    expected = tmp_path / "image_processed.jpg"  # Same path, will overwrite

    output_path = ImageService.generate_output_path(str(input_path))

    assert output_path == str(expected.resolve())


def test_generate_output_path_no_extension_defaults_to_png(tmp_path):
    """Files without extension default to .png output."""
    input_path = tmp_path / "image"
    expected = tmp_path / "image_processed.png"

    output_path = ImageService.generate_output_path(str(input_path))

    assert output_path == str(expected.resolve())


def test_generate_output_path_overwrites_existing(tmp_path):
    """Returns same path even if file exists (will overwrite)."""
    input_path = tmp_path / "image.jpg"
    existing_output = tmp_path / "image_processed.jpg"
    existing_output.write_bytes(b"processed")
    expected = tmp_path / "image_processed.jpg"  # Same as existing, will overwrite

    output_path = ImageService.generate_output_path(str(input_path))

    assert output_path == str(expected.resolve())
