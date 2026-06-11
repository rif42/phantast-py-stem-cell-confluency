---
date: 2026-06-11
topic: "Auto-Spawn PHANTAST Node on Image Import"
status: validated
---

## Problem Statement

The PHANTAST segmentation node is missing from the pipeline after importing an image. Users must manually click "Add" and select PHANTAST every time. Since PHANTAST is the core analysis step of this application and the Run button requires it, it should be auto-appended when an input node is created.

## Constraints

- **Single Page App** — no popups, no dialogs
- **Max 1 PHANTAST node** — existing enforcement must remain
- **Preserve parameters** — switching images must not reset tuned PHANTAST settings
- **MVC pattern** — keep models pure Python, UI logic in views/controllers
- **No duplicate spawning** — re-importing must not create a second PHANTAST node

## Approach

**Chosen:** Auto-append PHANTAST node in the UI layer (`MainWindow`) immediately after input node creation, conditional on no existing PHANTAST node in the pipeline.

**Why:** The MainWindow already orchestrates the input node → pipeline flow. This is the minimal, lowest-risk change. A controller-level approach would require new signals and add indirection without benefit at this stage.

## Architecture

```
User opens image/folder
    ↓
MainWindow._create_single_image_node()
MainWindow._create_image_folder_node()
    ↓
Create input node → pipeline_controller.add_node(input_node)
    ↓
[NEW] Check if "phantast" exists in pipeline.nodes
    ↓
[NEW] If missing: create phantast node with saved parameters
        → pipeline_controller.add_node(phantast_node)
    ↓
_refresh_pipeline_view() → UI re-renders with both nodes
```

## Components

### Modified: `src/ui/main_window.py`

Two methods updated with a shared helper:

- `_create_single_image_node(file_path)` — after input node creation, calls helper
- `_create_image_folder_node(folder_path)` — after input node creation, calls helper
- `_ensure_phantast_node()` — new private method:
  - Checks `pipeline_controller.pipeline.nodes` for any `node.type == "phantast"`
  - If found: do nothing (preserve existing params)
  - If not found: create `PipelineNode(type="phantast", ...)`, load saved params via `settings_interface.get_node_parameters("phantast")`, append via controller

### Unchanged: `src/controllers/pipeline_controller.py`

`add_node()` already appends and emits `pipeline_changed`. No change needed.

### Unchanged: `src/core/steps/phantast_step.py`

Algorithm implementation untouched.

## Data Flow

1. User triggers open image/folder
2. MainWindow clears old input nodes (existing behavior)
3. MainWindow creates new input node (existing behavior)
4. **MainWindow checks for existing PHANTAST node**
5. **If absent, creates PHANTAST node with persisted parameters**
6. MainWindow calls `_refresh_pipeline_view()` (existing behavior)
7. `PipelineStackWidget` renders both nodes with connecting line

## Error Handling

- **STEP_REGISTRY missing "phantast"** — defensive check: if not in registry, skip auto-append and log warning
- **Settings read failure** — create node with default empty parameters (fallback to step defaults)
- **Duplicate race condition** — idempotent check prevents double-add even if called twice

## Testing Strategy

- **Unit test:** `_ensure_phantast_node()` — verify node added when absent, skipped when present
- **Integration test:** Open image → assert pipeline nodes == `[input_single_image, phantast]`
- **Regression test:** Re-open different image → assert still only 1 PHANTAST node, params preserved
- **GUI test (pytest-qt):** Open folder via qtbot → verify PipelineStackWidget renders 2 nodes

## Open Questions

None. Design is validated.
