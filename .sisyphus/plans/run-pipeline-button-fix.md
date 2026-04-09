# Work Plan: Fix Run Pipeline Button State

## Objective
Fix the "Run Pipeline" button to:
1. **Stay enabled after running** (not greyed out) so users can quickly re-run with parameter changes
2. **Only enable when valid pipeline exists** (input node + segmentation node)

## Current Behavior Problems

### Problem 1: Button Greyed Out After Run
In `main_window.py` lines 537 and 1100:
```python
is_enabled = has_eligible_inputs and has_executable_nodes and not is_running  # <-- "not is_running" disables button during/after run
```

The `not is_running` condition causes the button to be disabled while pipeline executes, and it stays disabled until `_update_run_button_state()` is called again after completion.

### Problem 2: Button Enabled With Invalid Pipeline
Currently the button enables with ANY executable nodes. It should require:
- At least one input node (`input_single_image` or `input_image_folder`)
- At least one segmentation node (`phantast`)

## Required Changes

### File 1: `src/ui/main_window.py` - `_update_run_button_state()` method (lines 502-541)

**Remove the `not is_running` check** so button stays enabled after pipeline completes:

```python
def _update_run_button_state(self):
    """Enable run button when pipeline has required nodes."""
    pipeline_controller = getattr(self, "pipeline_controller", None)
    nodes = (
        list(pipeline_controller.pipeline.nodes)
        if pipeline_controller is not None
        else []
    )

    # Check for required node types
    input_nodes = [
        node for node in nodes 
        if node.type in ("input_single_image", "input_image_folder")
    ]
    segmentation_nodes = [
        node for node in nodes 
        if node.type == "phantast"
    ]
    has_input = len(input_nodes) > 0
    has_segmentation = len(segmentation_nodes) > 0

    folder_node = next(
        (node for node in nodes if node.type == "input_image_folder"),
        None,
    )

    if folder_node is not None:
        folder_path = str(folder_node.parameters.get("folder_path", ""))
        batch_snapshot = self.image_service.collect_folder_batch_input_snapshot(
            folder_path, self.image_model.files
        )
        has_eligible_inputs = len(batch_snapshot) > 0
        is_enabled = has_eligible_inputs and has_input and has_segmentation
        disabled_tooltip = (
            "Select a folder with images and add a PHANTAST segmentation step"
        )
    else:
        has_image = self.current_image_path is not None
        is_enabled = has_image and has_input and has_segmentation
        disabled_tooltip = "Load an image and add a PHANTAST segmentation step"

    self.pipeline_stack.run_button.setEnabled(is_enabled)
    if is_enabled:
        self.pipeline_stack.run_button.setToolTip("")
    else:
        self.pipeline_stack.run_button.setToolTip(disabled_tooltip)
```

### File 2: `src/ui/main_window.py` - `_set_processing_state()` method (lines 1092-1109)

**Remove line 1100** that disables the button during processing:

```python
def _set_processing_state(
    self, is_processing: bool, message: Optional[str] = None, percent: int = 0
):
    """Update status bar, cursor, and run button during execution."""
    if is_processing:
        self.status_label.setText(message or "Processing started...")
        self.status_progress.setVisible(True)
        self.status_progress.setValue(max(0, min(100, percent)))
        # REMOVED: self.pipeline_stack.run_button.setEnabled(False)
        self.pipeline_stack.run_button.setText("Run Pipeline")
        self.pipeline_stack.run_button.setToolTip("Pipeline is running")
        QApplication.setOverrideCursor(Qt.CursorShape.WaitCursor)
        return

    self.status_progress.setVisible(False)
    self.pipeline_stack.run_button.setText("Run Pipeline")
    if QApplication.overrideCursor() is not None:
        QApplication.restoreOverrideCursor()
```

## Verification Strategy

### Test Commands
```bash
# Run tests related to pipeline execution
python -m pytest tests/test_pipeline_execution.py -v

# Run all tests
python -m pytest tests/ -v
```

### Manual Verification Steps

1. **Open app** - Run Pipeline should be disabled (no input, no segmentation)
2. **Load single image** - Run Pipeline should be disabled (no segmentation node)
3. **Add CLAHE step only** - Run Pipeline should be disabled (no segmentation)
4. **Add PHANTAST step** - Run Pipeline should be enabled (input + segmentation)
5. **Click Run Pipeline** - Button should stay enabled during/after run
6. **Change PHANTAST parameters** - Run Pipeline should still be enabled
7. **Click Run Pipeline again** - Should re-run with new parameters
8. **Delete PHANTAST node** - Run Pipeline should be disabled
9. **Open folder mode** - Run Pipeline should require folder + PHANTAST

### Expected Behavior Matrix

| State | Input | CLAHE | PHANTAST | Button State |
|-------|-------|-------|----------|--------------|
| No image | - | - | - | Disabled |
| Image loaded | ✅ | - | - | Disabled (no segmentation) |
| Image + CLAHE | ✅ | ✅ | - | Disabled (no segmentation) |
| Image + PHANTAST | ✅ | - | ✅ | **Enabled** |
| Image + CLAHE + PHANTAST | ✅ | ✅ | ✅ | **Enabled** |
| While running | ✅ | - | ✅ | **Enabled** (changed from disabled) |
| After run completes | ✅ | - | ✅ | **Enabled** (changed from disabled) |
| Delete PHANTAST | ✅ | ✅ | - | Disabled |

## Commit Strategy

**Single commit** for both changes:
```
fix(ui): keep Run Pipeline enabled and require segmentation node

- Remove is_running check so button stays enabled after pipeline run
- Require both input node and segmentation node to enable button
- Update tooltip to indicate PHANTAST requirement

Fixes: Run Pipeline greyed out after execution
Fixes: Button enabled without segmentation step
```

## Success Criteria
- [ ] Run Pipeline button stays enabled after pipeline completes
- [ ] Run Pipeline button is disabled without input node
- [ ] Run Pipeline button is disabled without segmentation node (phantast)
- [ ] Run Pipeline button is enabled with input + phantast nodes
- [ ] Tooltip clearly indicates PHANTAST requirement
- [ ] All existing tests pass
- [ ] Manual test confirms expected behavior matrix
