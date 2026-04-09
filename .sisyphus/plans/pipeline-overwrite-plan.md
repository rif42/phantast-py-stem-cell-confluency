# Work Plan: Pipeline Output Overwrite Mode

## Objective
When a user processes an image that already has processed/mask files, overwrite the existing files instead of creating new ones with incremented suffixes. Each original image should always have exactly one `_processed` and one `_mask` file.

## Scope
- **IN**: Modify `ImageService.generate_output_path()` to use deterministic paths
- **IN**: Update existing tests that expect the old behavior  
- **OUT**: Changes to UI behavior, mask generation logic, or file discovery

## Current Behavior Problem

### In `src/services/image_service.py`:
```python
def generate_output_path(input_path: str) -> str:
    # ... lines 28-63
    while os.path.exists(candidate_path):  # <-- PROBLEM: Avoids overwriting
        counter = 1 if counter == 0 else counter + 1
        candidate_name = f"{base_name}_{counter}"
        candidate_path = os.path.abspath(...)
    return candidate_path
```

This creates:
- 1st run: `image_processed.png`
- 2nd run: `image_processed_1.png`  
- 3rd run: `image_processed_2.png`

### In `src/core/pipeline_worker.py` (lines 278-285):
```python
base_name = get_base_name(output_path)  # strips _processed suffix
mask_path = os.path.join(output_dir, f"{base_name}_mask.png")
```

This creates mask files that follow the same naming pattern as the output.

## Required Changes

### File 1: `src/services/image_service.py` (lines 28-63)
**Simplify `generate_output_path()` to return deterministic path:**

```python
@staticmethod
def generate_output_path(input_path: str) -> str:
    """Generate processed output path for an input image (always overwrites).

    Creates a deterministic path like 'image_processed.png'. If the file
    exists, it will be overwritten on the next pipeline run.

    Args:
        input_path: Absolute path to the input image

    Returns:
        Absolute path for the processed output image
    """
    abs_input_path = os.path.abspath(input_path)
    directory = os.path.dirname(abs_input_path)

    filename = os.path.basename(abs_input_path)
    name, ext = os.path.splitext(filename)
    if not ext:
        ext = ".png"

    # Strip existing _processed suffix to avoid double suffixes
    base_name = name if name.endswith("_processed") else f"{name}_processed"

    return os.path.abspath(os.path.join(directory, f"{base_name}{ext}"))
```

**Remove:** The entire while-loop that checks for file existence (lines 56-61).

### File 2: `tests/test_output_path.py`
**The tests reference a non-existent `MainWindow._generate_output_path()` method.**

Update to test `ImageService.generate_output_path()` directly:

```python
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
```

**Changes:**
1. Import `ImageService` instead of `MainWindow`
2. Call `ImageService.generate_output_path()` directly
3. Updated `test_generate_output_path_already_processed_suffix` to expect same path (no increment)
4. Renamed and updated `test_generate_output_path_avoids_existing_processed_file` to `test_generate_output_path_overwrites_existing` - now expects overwrite behavior

## Verification Commands

```bash
# Run the updated output path tests
python -m pytest tests/test_output_path.py -v

# Run pipeline tests to ensure no regressions
python -m pytest tests/test_pipeline_execution.py -v
python -m pytest tests/test_pipeline_worker.py -v

# Run all tests
python -m pytest tests/ -v
```

## Manual Verification Steps

1. Open an image in the app
2. Run pipeline → Creates `image_processed.png` and `image_mask.png`
3. Run pipeline again on same image
4. **Expected**: Same files are overwritten (no new files created)
5. Check folder: Should only have original + 1 processed + 1 mask

## Commit Strategy

**Commit 1**: Fix `ImageService.generate_output_path()` to use deterministic paths
```
fix(pipeline): overwrite existing processed/mask files on re-run

Change ImageService.generate_output_path() to return deterministic
paths instead of incrementing suffixes to avoid conflicts. This
ensures each original image always has exactly one _processed and
one _mask file, regardless of how many times the pipeline is run.

Fixes: multiple mask/processed files created on re-run
```

**Commit 2**: Update tests for new behavior
```
test: update output path tests for overwrite behavior

Update test_output_path.py to:
- Test ImageService directly instead of MainWindow
- Expect deterministic paths (no suffix incrementing)
- Verify overwrite behavior is intentional
```

## Success Criteria
- [ ] `ImageService.generate_output_path("image.jpg")` returns `.../image_processed.jpg`
- [ ] Running pipeline twice on same image overwrites the same files (no increments)
- [ ] Mask file is always `{basename}_mask.png` (no suffix increments)
- [ ] All tests pass
- [ ] Manual test confirms: re-running pipeline doesn't create new files
