# Work Plan: Keep Original Image Selected After Pipeline

## Objective
After running a pipeline, the app should stay on the original image, not switch to the `_processed` image. This prevents accidental re-processing of already-processed images.

## Root Cause

In `src/ui/main_window.py`, two methods force a switch to the processed image:

### 1. `_handle_pipeline_finished` (line 1040)
```python
self.current_image_path = output_path  # Switches to processed
self._processed_image_path = output_path
self.image_canvas.load_image(output_path)  # Loads processed onto canvas
self.comparison_controls.set_view_mode("processed")  # Forces processed view
```

### 2. `load_image_to_canvas` (lines 1260-1264)
When loading an image, if a processed variant exists, it auto-switches:
```python
if self._processed_image_path:
    self.comparison_controls.set_view_mode("processed")
    self.image_canvas.load_image(self._processed_image_path)
    self.current_image_path = self._processed_image_path  # Switches to processed
```

## Required Changes

### File: `src/ui/main_window.py`

**Change 1: `_handle_pipeline_finished` method (lines 1040-1048)**

CURRENT:
```python
# Line 1040 - Remove this line
self.current_image_path = output_path

self._processed_image_path = output_path
# Lines 1042-1047 - Don't auto-switch canvas
self.image_canvas.load_image(output_path)
self.comparison_controls.show()
self.comparison_controls.set_view_mode("processed")
```

FIXED:
```python
# Keep current_image_path pointing to ORIGINAL - REMOVE line 1040
# (current_image_path should still point to the original input)

self._processed_image_path = output_path

# Show comparison controls but stay on original view
self.comparison_controls.show()
self.comparison_controls.set_view_mode("original")

# Optional: Flash a notification that processing is complete
# self.status_label.setText(f"Processing complete. Output saved to: {os.path.basename(output_path)}")
```

**Change 2: `load_image_to_canvas` method (lines 1260-1264)**

CURRENT:
```python
if found_any:
    self.comparison_controls.show()
    if self._processed_image_path:
        self.comparison_controls.set_view_mode("processed")
        self.image_canvas.load_image(self._processed_image_path)
        self.current_image_path = self._processed_image_path
```

FIXED:
```python
if found_any:
    self.comparison_controls.show()
    # Stay on original image, don't auto-switch to processed
    self.comparison_controls.set_view_mode("original")
    # current_image_path already points to original, don't overwrite
```

## Verification Steps

1. Open original image `cell.png`
2. Run pipeline with PHANTAST step
3. Verify:
   - Button stays enabled (from previous fix)
   - Canvas still shows original image (not the processed output)
   - Comparison controls show "original" is selected
   - `current_image_path` still points to `cell.png` (not `cell_processed.png`)
4. Click "processed" in comparison controls → Should show processed image
5. Click "original" in comparison controls → Should show original image
6. Click "Run Pipeline" again → Should process original image again (not processed)

## Behavior Matrix

| Action | Before | After |
|--------|--------|-------|
| After pipeline completes | Auto-switches to processed | **Stays on original** |
| Load image with existing processed | Auto-switches to processed | **Stays on original** |
| User clicks "processed" toggle | Shows processed | Shows processed (unchanged) |
| User clicks "original" toggle | Shows original | Shows original (unchanged) |
| Re-run pipeline | Processes processed image | **Processes original image** |

## Commit Message
```
fix(ui): stay on original image after pipeline execution

Prevent automatic switching to processed image after pipeline
completion. The app now keeps the original image as the current
selection, preventing accidental re-processing of already-
processed images.

- Remove current_image_path overwrite in _handle_pipeline_finished
- Stay on original view instead of auto-switching to processed
- Fix load_image_to_canvas to not auto-switch to existing processed
```

## Success Criteria
- [ ] After pipeline completes, original image is still displayed
- [ ] current_image_path points to original, not processed
- [ ] Comparison controls show "original" as selected after run
- [ ] Re-running pipeline processes the original image
- [ ] User can still manually toggle to processed view
- [ ] All tests pass
