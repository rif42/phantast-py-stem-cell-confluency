# Main Canvas Ruler

## TL;DR
> **Summary**: Add a transient click-drag pixel ruler to the main image canvas by introducing a scene-level ruler overlay, routing the existing `📏` toolbar button through explicit canvas tool state, and preserving zoom/pan/crop behavior without any new windows or dialogs.
> **Deliverables**:
> - Transient ruler overlay for `ImageCanvas`
> - Toolbar wiring for the existing `📏` button in `MainWindow`
> - Pure-Python pixel distance helper and automated pytest/qtbot coverage
> - Agent-executed verification evidence under `.sisyphus/evidence/`
> **Effort**: Medium
> **Parallel**: YES - 2 waves
> **Critical Path**: Task 1 → Task 3 → Task 4 → Task 5 → Task 6

## Context
### Original Request
- "add ruler function in main canvas"

### Interview Summary
- User selected a **transient click-drag** ruler, not a persistent annotation.
- User selected **pixels only**; no physical calibration workflow is in scope.
- User selected **tests-after**; automated tests plus agent-run QA remain mandatory.

### Metis Review (gaps addressed)
- Enforce **mutual exclusion** between ruler, crop, and pan drag interactions.
- Keep ruler behavior **scene/image pixel based**, never viewport/screen pixel based.
- Keep `MainWindow` limited to button/status wiring; keep ruler behavior inside `ImageCanvas`.
- Add explicit cleanup rules for tool switch, image change, cancelled/zero-length drag, and repeated use.
- Block scope creep: no persistent annotations, calibration, export, multi-ruler, dialogs, or generalized annotation framework.

## Work Objectives
### Core Objective
Add a main-canvas ruler tool that lets a user activate the existing `📏` control, click-drag across a loaded image, see a transient line with inline pixel distance while dragging, and receive a final pixel measurement on release without breaking existing crop, pan, zoom, or empty-state behavior.

### Deliverables
- `src/services/measurement_service.py` with pure-Python pixel distance and formatting helpers
- `src/ui/ruler_overlay.py` scene-owned transient ruler visualization
- `src/ui/image_canvas.py` updates for explicit tool state, ruler drag lifecycle, ruler signals, and cleanup
- `src/ui/main_window.py` updates for `📏` button wiring, mutual exclusion with pan/crop, and status text updates
- `tests/services/test_measurement_service.py`
- `tests/test_image_canvas_ruler.py`
- `tests/test_main_window_ruler.py`

### Definition of Done (verifiable conditions with commands)
- `rtk pytest tests/services/test_measurement_service.py -v` passes.
- `rtk pytest tests/test_image_canvas_ruler.py -v` passes.
- `rtk pytest tests/test_main_window_ruler.py -v` passes.
- `rtk pytest tests/ -v` passes with the new ruler coverage included.
- `rtk ruff check src/ tests/` passes.
- Ruler interactions use scene/image coordinates and produce identical pixel distances across zoom levels.
- Activating ruler mode disables conflicting drag tools and clears transient ruler visuals on mode exit and image change.

### Must Have
- Ruler available only when an image is loaded in `ImageCanvas`.
- Inline ruler label shown near the measurement line while dragging.
- Final measurement written to `MainWindow.status_label` as `Measured: <N> px` on successful release.
- Same-point or sub-1-pixel drags treated as cancelled: clear visuals and do not publish a final measurement.
- Crop and ruler are mutually exclusive; selecting crop hides/clears ruler state, and activating ruler hides crop overlay.
- Pan drag and ruler drag are mutually exclusive; when ruler mode is active, left-drag measures instead of panning.
- Wheel zoom remains available while ruler mode is active.

### Must NOT Have (guardrails, AI slop patterns, scope boundaries)
- No dialogs, popups, tooltip windows, or extra top-level widgets.
- No worker-thread changes, background processing, or controller refactors.
- No physical calibration, micron/mm conversion, scale bars, export, save/load, undo history, or multi-ruler persistence.
- No viewport-pixel measurement logic.
- No unrelated cleanup/refactor in `MainWindow`, crop overlay, or pipeline execution code.

## Verification Strategy
> ZERO HUMAN INTERVENTION - all verification is agent-executed.
- Test decision: **tests-after** using `pytest` + `pytest-qt/qtbot`
- QA policy: Every task includes agent-executed happy-path and failure/edge-path scenarios.
- Evidence:
  - `.sisyphus/evidence/task-1-measurement-service.log`
  - `.sisyphus/evidence/task-2-ruler-overlay.log`
  - `.sisyphus/evidence/task-3-image-canvas-ruler.log`
  - `.sisyphus/evidence/task-4-canvas-interaction.log`
  - `.sisyphus/evidence/task-5-main-window-ruler.log`
  - `.sisyphus/evidence/task-6-ruler-regressions.log`

## Execution Strategy
### Parallel Execution Waves
> Target: 5-8 tasks per wave. <3 per wave (except final) = under-splitting.
> Extract shared dependencies as Wave-1 tasks for max parallelism.

Wave 1: Task 1 (pure measurement helper), Task 2 (scene overlay), Task 3 (canvas tool-state foundation)

Wave 2: Task 4 (canvas drag interaction + qtbot coverage), Task 5 (main-window wiring + toolbar/status behavior), Task 6 (regression/cleanup/zoom/no-image validation)

### Dependency Matrix (full, all tasks)
| Task | Depends On | Blocks |
|---|---|---|
| 1 | none | 3, 4, 6 |
| 2 | none | 3, 4, 6 |
| 3 | 1, 2 | 4, 5, 6 |
| 4 | 1, 2, 3 | 5, 6 |
| 5 | 3, 4 | 6 |
| 6 | 1, 2, 3, 4, 5 | Final Verification |

### Agent Dispatch Summary (wave → task count → categories)
- Wave 1 → 3 tasks → `quick`, `unspecified-low`
- Wave 2 → 3 tasks → `quick`, `unspecified-low`
- Final Verification → 4 tasks → `oracle`, `unspecified-high`, `deep`

## TODOs
> Implementation + Test = ONE task. Never separate.
> EVERY task MUST have: Agent Profile + Parallelization + QA Scenarios.

- [x] 1. Add pure pixel measurement helper

  **What to do**: Create `src/services/measurement_service.py` with a small `MeasurementService` class that stays PyQt-free and exposes exactly two static methods: `pixel_distance(start_xy: tuple[float, float], end_xy: tuple[float, float]) -> float` using Euclidean distance, and `format_pixels(distance: float) -> str` returning rounded whole-pixel strings like `"5 px"`. Add `tests/services/test_measurement_service.py` covering 3-4-5 distance, reverse-point symmetry, fractional rounding, same-point zero distance, and large-value formatting.
  **Must NOT do**: Do not import PyQt6, do not add calibration/unit conversion, and do not modify `src/services/__init__.py` unless a direct import proves impossible.

  **Recommended Agent Profile**:
  - Category: `quick` - Reason: isolated pure-Python file pair with straightforward assertions.
  - Skills: `[]` - no specialized skill required for a small service helper.
  - Omitted: `[pyqt6-ui-development-rules, test-driven-development]` - no QWidget work here, and the user explicitly chose tests-after instead of TDD.

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 3, 4, 6 | Blocked By: none

  **References** (executor has NO interview context - be exhaustive):
  - Pattern: `src/services/image_service.py:1-141` - static utility service style, docstring tone, and PyQt-free service boundary.
  - Test: `tests/test_output_path.py:1-50` - simple pure-Python pytest style for service helpers.
  - Test: `tests/services/test_state_manager.py:12-145` - service-focused tests that isolate dependencies instead of involving UI.

  **Acceptance Criteria** (agent-executable only):
  - [ ] `rtk pytest tests/services/test_measurement_service.py -v` passes.
  - [ ] A test proves `MeasurementService.pixel_distance((10, 10), (13, 14)) == 5.0`.
  - [ ] A test proves `MeasurementService.format_pixels(5.49) == "5 px"` and `MeasurementService.format_pixels(5.5) == "6 px"`.

  **QA Scenarios** (MANDATORY - task incomplete without these):
  ```
  Scenario: Deterministic pixel distance helper
    Tool: Bash
    Steps: run `rtk pytest tests/services/test_measurement_service.py -k "distance or format" -v | Tee-Object .sisyphus/evidence/task-1-measurement-service.log`
    Expected: all targeted tests pass and the log contains a passing 3-4-5 distance assertion.
    Evidence: .sisyphus/evidence/task-1-measurement-service.log

  Scenario: Zero-distance edge case
    Tool: Bash
    Steps: run `rtk pytest tests/services/test_measurement_service.py -k "zero or same_point" -v | Tee-Object .sisyphus/evidence/task-1-measurement-service-edge.log`
    Expected: same-point input returns `0.0` without error and formatting remains `0 px`.
    Evidence: .sisyphus/evidence/task-1-measurement-service-edge.log
  ```

  **Commit**: YES | Message: `test(canvas): add ruler measurement service and contracts` | Files: `src/services/measurement_service.py`, `tests/services/test_measurement_service.py`

- [x] 2. Add passive scene-level ruler overlay

  **What to do**: Create `src/ui/ruler_overlay.py` as a scene-owned `QGraphicsObject` that only renders ruler visuals. It must own a line item and a text item, expose `set_bounds(QRectF)`, `update_measurement(start: QPointF, end: QPointF, text: str)`, `clear_measurement()`, and `has_measurement()`, clamp rendered endpoints to image bounds, and keep the text legible under zoom via `ItemIgnoresTransformations`. The overlay must be passive: no mouse event handling, no drag state, and no persistence beyond the current transient measurement.
  **Must NOT do**: Do not copy `CropOverlay` handle/resize logic, do not emit business events from the overlay, and do not create any QWidget/dialog wrapper.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` - Reason: small PyQt graphics item with rendering details and no wider architecture work.
  - Skills: `[pyqt6-ui-development-rules]` - enforce scene embedding, parent safety, and GUI-thread-only behavior.
  - Omitted: `[test-driven-development]` - user selected tests-after.

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 3, 4, 6 | Blocked By: none

  **References** (executor has NO interview context - be exhaustive):
  - Pattern: `src/ui/crop_overlay.py:19-33` - `QGraphicsObject` + signal/item organization for a scene-level overlay.
  - Pattern: `src/ui/crop_overlay.py:47-94` - constructor structure, parent handling, and item flag setup.
  - Pattern: `src/ui/crop_overlay.py:416-432` - `show()`, `hide()`, and `boundingRect()` expectations for a scene-owned overlay object.
  - Pattern: `src/ui/image_canvas.py:21-42` - existing scene item registration and z-ordering in the canvas.

  **Acceptance Criteria** (agent-executable only):
  - [ ] `rtk pytest tests/test_image_canvas_ruler.py -k "ruler_overlay" -v` passes.
  - [ ] The overlay renders a line and label when updated, and `clear_measurement()` hides both items.
  - [ ] The overlay does not consume drag logic; interaction stays in `ImageCanvas`.

  **QA Scenarios** (MANDATORY - task incomplete without these):
  ```
  Scenario: Overlay visibility lifecycle
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "ruler_overlay and visibility" -v | Tee-Object .sisyphus/evidence/task-2-ruler-overlay.log`
    Expected: a test proves `update_measurement()` shows the line/label and `clear_measurement()` removes them.
    Evidence: .sisyphus/evidence/task-2-ruler-overlay.log

  Scenario: Overlay bound clamping
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "ruler_overlay and clamp" -v | Tee-Object .sisyphus/evidence/task-2-ruler-overlay-edge.log`
    Expected: a test proves endpoints outside image bounds are rendered within the configured scene rect.
    Evidence: .sisyphus/evidence/task-2-ruler-overlay-edge.log
  ```

  **Commit**: YES | Message: `feat(canvas): add transient ruler overlay scaffold` | Files: `src/ui/ruler_overlay.py`, `tests/test_image_canvas_ruler.py`

- [x] 3. Add canvas tool-state foundation for ruler mode

  **What to do**: Extend `src/ui/image_canvas.py` to instantiate `RulerOverlay`, introduce a single private tool-state field (`none`, `pan`, `crop`, `ruler`) with helper methods that keep drag tools mutually exclusive, and add public APIs `set_ruler_mode(enabled: bool)`, `clear_ruler_measurement()`, and `is_ruler_mode_active()`. Add `ruler_measurement_changed = pyqtSignal(int)` and `ruler_measurement_finished = pyqtSignal(int)` for rounded pixel distances. `load_image()` must clear any stale ruler visuals/state, and `set_crop_mode(True)` / `set_pan_mode(True)` must clear ruler state before activating their own mode.
  **Must NOT do**: Do not move tool-state ownership into `MainWindow`, do not break existing `set_crop_mode(...)` behavior, and do not allow ruler activation to bypass the no-image guard.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` - Reason: central canvas state change touching existing interaction code paths.
  - Skills: `[pyqt6-ui-development-rules]` - maintain clean signal/slot and embedded-widget behavior.
  - Omitted: `[test-driven-development]` - user selected tests-after.

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: 4, 5, 6 | Blocked By: 1, 2

  **References** (executor has NO interview context - be exhaustive):
  - Pattern: `src/ui/image_canvas.py:13-59` - current canvas signals, scene setup, and crop overlay registration.
  - Pattern: `src/ui/image_canvas.py:60-77` - image load/reset lifecycle where ruler cleanup must be added.
  - Pattern: `src/ui/image_canvas.py:119-145` - current pan-mode API that must be folded into exclusive tool-state handling.
  - Pattern: `src/ui/image_canvas.py:146-212` - current crop-mode API that must remain stable while clearing ruler state on entry.
  - Pattern: `src/ui/crop_overlay.py:381-393` - signal emission pattern for live and finished interaction updates.
  - Helper: `src/services/measurement_service.py` - canonical pixel distance and formatting source from Task 1.
  - Overlay: `src/ui/ruler_overlay.py` - passive rendering object from Task 2.

  **Acceptance Criteria** (agent-executable only):
  - [ ] `rtk pytest tests/test_image_canvas_ruler.py -k "toggle_ruler_mode or ruler_ignored_without_image or ruler_and_crop_are_mutually_exclusive" -v` passes.
  - [ ] Activating ruler mode clears any existing crop overlay visuals and disables pan drag behavior.
  - [ ] Loading a new image or clearing the current image removes any active ruler artifacts.

  **QA Scenarios** (MANDATORY - task incomplete without these):
  ```
  Scenario: Tool-state exclusivity foundation
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "toggle_ruler_mode or mutually_exclusive" -v | Tee-Object .sisyphus/evidence/task-3-image-canvas-ruler.log`
    Expected: tests prove ruler, crop, and pan cannot be simultaneously active drag tools.
    Evidence: .sisyphus/evidence/task-3-image-canvas-ruler.log

  Scenario: No-image safety
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "ignored_without_image" -v | Tee-Object .sisyphus/evidence/task-3-image-canvas-ruler-edge.log`
    Expected: enabling ruler mode without a loaded image causes no crash, no emitted measurement, and no visible overlay.
    Evidence: .sisyphus/evidence/task-3-image-canvas-ruler-edge.log
  ```

  **Commit**: YES | Message: `feat(canvas): add ruler tool state foundation` | Files: `src/ui/image_canvas.py`, `src/ui/ruler_overlay.py`, `tests/test_image_canvas_ruler.py`

- [x] 4. Implement ruler drag lifecycle in `ImageCanvas`

  **What to do**: Update `ImageCanvas.mousePressEvent`, `mouseMoveEvent`, and `mouseReleaseEvent` so that when the active tool is `ruler` and an image is loaded, left-drag measures in **scene/image coordinates**. On press, capture a clamped scene start point; on move, update the overlay line/label using `MeasurementService`; on release, emit `ruler_measurement_finished` only if the Euclidean distance is at least `1.0` pixel, then clear the overlay immediately. Reverse-direction drags must work, wheel zoom must remain unchanged, and ruler drag must never leave stacked stale scene items.
  **Must NOT do**: Do not measure in viewport coordinates, do not hijack wheel zoom, do not leave the overlay visible after a completed drag, and do not emit a final measurement for cancelled/sub-1-pixel drags.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` - Reason: event-routing change in the main canvas with moderate regression risk.
  - Skills: `[pyqt6-ui-development-rules]` - keeps GUI-thread interaction and event ownership correct.
  - Omitted: `[test-driven-development]` - user selected tests-after.

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 5, 6 | Blocked By: 1, 2, 3

  **References** (executor has NO interview context - be exhaustive):
  - Pattern: `src/ui/image_canvas.py:215-276` - current event override locations that must gain ruler routing without breaking pan.
  - Pattern: `src/ui/crop_overlay.py:224-379` - interaction lifecycle structure (press → move → release → finished).
  - Pattern: `src/ui/crop_overlay.py:381-393` - separate live/final signal emission model.
  - Helper: `src/services/measurement_service.py` - canonical distance and label text source.
  - Overlay: `src/ui/ruler_overlay.py` - passive drawing target from Task 2.
  - Test style: `tests/test_pipeline_worker.py:31-125` - `qtbot.waitSignal(...)` and event-driven assertions.

  **Acceptance Criteria** (agent-executable only):
  - [ ] `rtk pytest tests/test_image_canvas_ruler.py -k "measure_distance_pixels or zoom_does_not_change_pixel_distance" -v` passes.
  - [ ] A drag representing a 3-4-5 triangle reports `5 px`.
  - [ ] The same scene endpoints report the same final pixel count before and after zooming the canvas.
  - [ ] Releasing after a same-point or sub-1-pixel drag emits no final measurement and leaves no visible ruler overlay.

  **QA Scenarios** (MANDATORY - task incomplete without these):
  ```
  Scenario: Happy-path pixel measurement
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "measure_distance_pixels" -v | Tee-Object .sisyphus/evidence/task-4-canvas-interaction.log`
    Expected: qtbot drag from scene `(10, 10)` to `(13, 14)` emits `ruler_measurement_finished` with `5` and clears the transient overlay.
    Evidence: .sisyphus/evidence/task-4-canvas-interaction.log

  Scenario: Zoom invariance and cancel edge case
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "zoom_does_not_change_pixel_distance or cancelled_short_drag" -v | Tee-Object .sisyphus/evidence/task-4-canvas-interaction-edge.log`
    Expected: identical scene endpoints keep the same pixel result across zoom, and a too-short drag emits no final measurement.
    Evidence: .sisyphus/evidence/task-4-canvas-interaction-edge.log
  ```

  **Commit**: YES | Message: `feat(canvas): add transient ruler drag behavior` | Files: `src/ui/image_canvas.py`, `tests/test_image_canvas_ruler.py`

- [x] 5. Wire the existing `📏` toolbar button in `MainWindow`

  **What to do**: Promote `btn_measure` to `self.btn_measure`, make it checkable, add a dedicated toggle handler, and wire it to `ImageCanvas.set_ruler_mode(...)`. The handler must set the active toolbar style consistently with the existing pan button, uncheck pan when ruler activates, and deactivate ruler when crop selection is opened from a crop node. Connect `ImageCanvas.ruler_measurement_finished` to `self.status_label.setText(f"Measured: {pixels} px")`. Also clear/disable ruler state from empty-state and image-reset flows so the button never stays visually active without a loaded image.
  **Must NOT do**: Do not move drag logic into `MainWindow`, do not alter pipeline execution status flows beyond writing the final ruler message, and do not leave ruler mode active when crop selection becomes active.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` - Reason: small but high-impact main-window wiring and toolbar-state synchronization.
  - Skills: `[pyqt6-ui-development-rules]` - maintain proper widget parenting and UI-only responsibilities.
  - Omitted: `[test-driven-development]` - user selected tests-after.

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 6 | Blocked By: 3, 4

  **References** (executor has NO interview context - be exhaustive):
  - Pattern: `src/ui/main_window.py:180-196` - existing `status_label` and status bar update location.
  - Pattern: `src/ui/main_window.py:316-352` - existing toolbar construction and zoom-label wiring where the `📏` button already exists.
  - Pattern: `src/ui/main_window.py:454-483` - signal wiring section where canvas ruler signals must be connected.
  - Pattern: `src/ui/main_window.py:633-651` - current pan toggle/zoom action style pattern.
  - Pattern: `src/ui/main_window.py:803-853` - crop-node selection flow that must deactivate ruler mode.
  - Pattern: `src/ui/main_window.py:772-789` - reset flow where ruler state must be cleared on image reset.
  - API: `src/ui/image_canvas.py` - `set_ruler_mode(...)`, `set_crop_mode(...)`, and ruler signals from Tasks 3-4.

  **Acceptance Criteria** (agent-executable only):
  - [ ] `rtk pytest tests/test_main_window_ruler.py -v` passes.
  - [ ] Clicking the `📏` toolbar control activates ruler mode and unchecks pan.
  - [ ] Selecting a crop node deactivates the ruler button/state before enabling crop mode.
  - [ ] Completing a valid ruler drag updates `status_label` with `Measured: <N> px`.

  **QA Scenarios** (MANDATORY - task incomplete without these):
  ```
  Scenario: Toolbar-to-canvas ruler wiring
    Tool: Bash
    Steps: run `rtk pytest tests/test_main_window_ruler.py -k "toolbar_ruler_toggle" -v | Tee-Object .sisyphus/evidence/task-5-main-window-ruler.log`
    Expected: qtbot click on the `📏` button activates canvas ruler mode, clears pan mode, and applies the active toolbar styling.
    Evidence: .sisyphus/evidence/task-5-main-window-ruler.log

  Scenario: Crop-mode exclusivity and status update
    Tool: Bash
    Steps: run `rtk pytest tests/test_main_window_ruler.py -k "crop_selection_disables_ruler or status_label_updates_after_measurement" -v | Tee-Object .sisyphus/evidence/task-5-main-window-ruler-edge.log`
    Expected: selecting crop deactivates ruler mode, and a finished measurement writes `Measured: <N> px` to the status bar.
    Evidence: .sisyphus/evidence/task-5-main-window-ruler-edge.log
  ```

  **Commit**: YES | Message: `feat(ui): wire main canvas ruler control` | Files: `src/ui/main_window.py`, `tests/test_main_window_ruler.py`, `tests/test_image_canvas_ruler.py`

- [ ] 6. Add cleanup and regression coverage for repeated use

  **What to do**: Finish the feature by adding regression coverage and any minimal fixes required for: repeated measurements not stacking scene items, ruler cleanup on `load_image()` and input reset, no-image safety, reverse-direction drags, and wheel zoom remaining usable while ruler mode is active. End with targeted ruler test files, full test suite, and `ruff` validation. If a helper assertion needs introspection support (for example counting only one ruler overlay in the scene), add the smallest non-production-facing helper necessary.
  **Must NOT do**: Do not broaden scope into keyboard shortcuts, persistent history, or generic annotation management.

  **Recommended Agent Profile**:
  - Category: `quick` - Reason: mostly regression tests plus narrow cleanup fixes.
  - Skills: `[pyqt6-ui-development-rules]` - ensures cleanup respects existing UI lifecycle.
  - Omitted: `[test-driven-development]` - user selected tests-after.

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: Final Verification | Blocked By: 1, 2, 3, 4, 5

  **References** (executor has NO interview context - be exhaustive):
  - Pattern: `src/ui/image_canvas.py:60-77` - image-load reset path that must clear ruler artifacts.
  - Pattern: `src/ui/main_window.py:485-506` - empty-state visibility updates after image removal.
  - Pattern: `src/ui/main_window.py:772-789` - reset-for-input-deletion path that must clear ruler state.
  - Pattern: `src/ui/main_window.py:956-958` - batch/reset flow already clearing overlay-related state; mirror cleanup discipline without changing batch semantics.
  - Test style: `tests/test_pipeline_worker.py:94-125` - event-loop-safe assertions for UI behavior.
  - Test files: `tests/test_image_canvas_ruler.py`, `tests/test_main_window_ruler.py`, `tests/services/test_measurement_service.py`.

  **Acceptance Criteria** (agent-executable only):
  - [ ] `rtk pytest tests/test_image_canvas_ruler.py tests/test_main_window_ruler.py tests/services/test_measurement_service.py -v` passes.
  - [ ] `rtk pytest tests/ -v` passes.
  - [ ] `rtk ruff check src/ tests/` passes.
  - [ ] A regression test proves repeated ruler drags do not accumulate stale scene items.

  **QA Scenarios** (MANDATORY - task incomplete without these):
  ```
  Scenario: Repeated-use regression sweep
    Tool: Bash
    Steps: run `rtk pytest tests/test_image_canvas_ruler.py -k "repeated_measurements or reverse_drag or cleanup_on_load_image" -v | Tee-Object .sisyphus/evidence/task-6-ruler-regressions.log`
    Expected: repeated drags reuse/clear the same transient overlay, reverse drags report the same distance, and loading a new image clears active ruler visuals.
    Evidence: .sisyphus/evidence/task-6-ruler-regressions.log

  Scenario: Full validation gate
    Tool: Bash
    Steps: run `rtk pytest tests/ -v | Tee-Object .sisyphus/evidence/task-6-full-test-suite.log`; then run `rtk ruff check src/ tests/ | Tee-Object .sisyphus/evidence/task-6-ruff.log`
    Expected: full suite passes and lint is clean with no ruler-related regressions.
    Evidence: .sisyphus/evidence/task-6-full-test-suite.log, .sisyphus/evidence/task-6-ruff.log
  ```

  **Commit**: YES | Message: `test(ui): cover ruler cleanup zoom and exclusivity regressions` | Files: `tests/test_image_canvas_ruler.py`, `tests/test_main_window_ruler.py`, `tests/services/test_measurement_service.py`, `src/ui/image_canvas.py`, `src/ui/main_window.py`

## Final Verification Wave (MANDATORY — after ALL implementation tasks)
> 4 review agents run in PARALLEL. ALL must APPROVE. Present consolidated results to user and get explicit "okay" before completing.
> **Do NOT auto-proceed after verification. Wait for user's explicit approval before marking work complete.**
> **Never mark F1-F4 as checked before getting user's okay.** Rejection or user feedback -> fix -> re-run -> present again -> wait for okay.
- [ ] F1. Plan Compliance Audit — oracle
- [ ] F2. Code Quality Review — unspecified-high
- [ ] F3. Real Manual QA — unspecified-high (+ playwright if UI)
- [ ] F4. Scope Fidelity Check — deep

## Commit Strategy
- Prefer four atomic commits aligned to behavior slices:
  1. `test(canvas): add ruler measurement service and canvas contracts`
  2. `feat(canvas): add transient ruler overlay and canvas tool state`
  3. `feat(ui): wire main canvas ruler control`
  4. `test(ui): cover ruler cleanup zoom and exclusivity regressions`
- Do not combine unrelated refactors with ruler work.

## Success Criteria
- The `📏` control in `MainWindow` activates ruler mode without opening any new window.
- Dragging on a loaded canvas shows a transient measurement line and inline pixel label.
- Releasing after a valid drag publishes `Measured: <N> px` in the status bar and clears transient ruler visuals.
- Crop selection and pan drag cannot conflict with the ruler tool.
- Pixel distances remain correct under zoom.
- Zero-length/no-image/tool-switch/image-change flows clear ruler artifacts safely.
- Targeted tests and full-suite validation pass.
