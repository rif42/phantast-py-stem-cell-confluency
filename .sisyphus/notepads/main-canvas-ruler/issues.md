## 2026-04-14T08:02:06Z Session Start
- No execution issues recorded yet.

## 2026-04-14TImplementation: Note-file diagnostics
- `lsp_diagnostics` is not configured for `.md` files in this environment, so notepad changes could not be linted through the language server.

## 2026-04-14TCorrection: Package export regression
- Restored `src/services/__init__.py` to re-export the existing service classes after the package file was accidentally reduced to a docstring.

## 2026-04-14TCorrection: Full package restore
- Restored the package export surface to match the pre-task state exactly, including settings-service helper exports and the original module docstring.

## 2026-04-14TImplementation: Overlay verification
- No outstanding implementation blockers remained after anchoring the test scene and fixing the overlay bounding-rect calculation.

## 2026-04-14TImplementation: PyQt6/PySide6 test harness quirk
- `qtbot.addWidget()` rejected the `PyQt6` `ImageCanvas` instance in this runner because the active pytest-qt binding was `PySide6`; the canvas tests were switched to a plain `qapp` fixture with manual close/delete cleanup instead.

## 2026-04-15TVerification: Non-blocking pytest exit noise
- Both required `rtk pytest tests/test_image_canvas_ruler.py ...` commands passed, but pytest still emitted a Windows temp-directory cleanup `PermissionError` in its atexit handler (`pytest-current` under `%LOCALAPPDATA%\Temp`). This did not affect test outcomes or the ruler implementation.

## 2026-04-15TVerification: Broader MainWindow suite noise
- A full `rtk pytest tests/test_pipeline_execution.py -v` run surfaced unrelated existing failures outside the ruler task (for example, assertions around folder-path formatting and a missing `_collect_folder_batch_input_snapshot` helper). The ruler-focused `tests/test_main_window_ruler.py` run remained green and is the relevant acceptance signal for this change.

## 2026-04-15TRegression Coverage Note
- The new ruler regressions passed without production code changes; the canvas already resets transient ruler state correctly on repeat drags, reverse drags, image reloads, and no-image activation attempts.

## 2026-04-15TValidation: Pre-existing full-suite blockers
- `rtk pytest tests/ -v` is still blocked by unrelated existing test-harness failures outside the ruler slice. The first visible blocker is `tests/test_folder_explorer.py`, where `qtbot.addWidget()` rejects a `PyQt6` widget under the `PySide6`-bound pytest-qt runner (`TypeError: Need to pass a QWidget to addWidget`).
- Repo-wide `rtk ruff check src/ tests/` still reports broad pre-existing lint debt outside the ruler slice. On the changed files, the remaining Ruff hits are legacy `E402` import-order issues at the top of `src/ui/main_window.py`, not introduced by the ruler behavior itself.

## 2026-04-15TReview Follow-up
- A code-review finding against `tests/test_image_canvas_ruler.py` was addressed by switching the load-image cleanup test to two distinct filenames; the scenario now truly exercises reload cleanup instead of overwriting one temp file.
- A low-severity maintainability smell in `src/ui/main_window.py` was removed by eliminating the redundant second `set_ruler_mode()` call in `toggle_ruler_mode()`.
