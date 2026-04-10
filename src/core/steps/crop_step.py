"""Crop processing step.

Crops a region of interest from the image using numpy slicing.
Handles both grayscale and color images.
"""

import cv2
import numpy as np
from typing import Any

from . import register_step, StepParameter


STEP_NAME = "crop"
STEP_DESCRIPTION = "Crops a region of interest from the image"
STEP_ICON = "✂️"
STEP_CATEGORY = "image_processing"

STEP_PARAMETERS = [
    StepParameter(
        name="x",
        type="int",
        default=0,
        min=0,
        description="X coordinate of crop region",
    ),
    StepParameter(
        name="y",
        type="int",
        default=0,
        min=0,
        description="Y coordinate of crop region",
    ),
    StepParameter(
        name="width",
        type="int",
        default=0,
        min=0,
        description="Width of crop region (0 = auto/max)",
    ),
    StepParameter(
        name="height",
        type="int",
        default=0,
        min=0,
        description="Height of crop region (0 = auto/max)",
    ),
]


@register_step
def process(
    image: np.ndarray, x: int = 0, y: int = 0, width: int = 0, height: int = 0
) -> np.ndarray:
    """Crop a region of interest from the image.

    Args:
        image: Input image as numpy array (grayscale or color)
        x: X coordinate of crop region (default 0)
        y: Y coordinate of crop region (default 0)
        width: Width of crop region, 0 means auto to image edge (default 0)
        height: Height of crop region, 0 means auto to image edge (default 0)

    Returns:
        Cropped image as numpy array
    """
    # Get image dimensions
    if len(image.shape) == 2:
        img_height, img_width = image.shape
    else:
        img_height, img_width = image.shape[:2]

    # Handle auto width/height
    if width == 0:
        width = img_width - x
    if height == 0:
        height = img_height - y

    # Clamp to valid bounds
    x = max(0, min(x, img_width))
    y = max(0, min(y, img_height))
    width = max(0, min(width, img_width - x))
    height = max(0, min(height, img_height - y))

    # Handle edge case: zero-size crop
    if width == 0 or height == 0:
        # Return empty image with same channels
        if len(image.shape) == 2:
            return np.zeros((0, 0), dtype=image.dtype)
        else:
            return np.zeros((0, 0, image.shape[2]), dtype=image.dtype)

    # Crop using numpy slicing
    cropped = image[y : y + height, x : x + width]

    return cropped
