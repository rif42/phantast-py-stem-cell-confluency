## 2026-04-14T08:02:06Z Session Start
- Plan activated for main-canvas-ruler.
- Prior planning established: transient click-drag ruler, pixels only, tests-after, scene/image-coordinate measurement, mutual exclusion with crop and pan drag.

## 2026-04-14T08:02:06Z Research Findings
- `tests/conftest.py` is only `sys.path` bootstrapping; there are no shared pytest fixtures there yet.
- Best widget-fixture pattern is `tests/test_folder_explorer.py:10-25`: session-scoped `qapp`, then a `panel(qtbot, qapp)` fixture that creates the widget, calls `qtbot.addWidget(widget)`, and `widget.show()`.
- Best async/signal pattern is `tests/test_pipeline_worker.py:31-125` and `tests/test_pipeline_execution.py:51-74, 82-118`: use `qtbot.waitSignal(...)` around direct calls into the worker/executor, plus `qtbot.waitUntil(...)` for background progress checks.
- Best MainWindow integration pattern is `tests/test_pipeline_execution.py:316-579` and `960-1139`: instantiate `MainWindow()` directly, monkeypatch dialog/controller methods, assert internal state, and always `window.close()` at the end.
- Service-style pattern lives in `tests/services/test_state_manager.py:12-145` and `tests/services/test_session_validation.py:12-111`: mock PyQt6/QSettings before import, then test pure service behavior with `patch`/`MagicMock` instead of qtbot.
- No dedicated `ImageCanvas`-named test file or direct `ImageCanvas` test match was found in the local suite; ruler coverage will likely need a new `tests/test_image_canvas_ruler.py` plus a `MainWindow` wiring test file.

## 2026-04-14T08:18:00Z Main-canvas ruler touchpoints
- `src/ui/image_canvas.py:13-76` is the core canvas entry: signals, scene setup, `CropOverlay` registration, and `load_image()` reset behavior (`clear_overlay()`, `setSceneRect()`, `resetTransform()`, `current_scale = 1.0`).
- `src/ui/image_canvas.py:114-117` and `119-125` are the existing overlay/pan cleanup paths; `set_pan_mode()` is the current pan toggle that a ruler mode must neutralize.
- `src/ui/image_canvas.py:146-189` is the crop-mode entry/exit path; this is the main mutual-exclusion boundary for ruler vs crop.
- `src/ui/image_canvas.py:201-276` is the interaction surface to extend or gate for ruler click-drag behavior (`update_crop_rect()`, `wheelEvent()`, `mousePressEvent()`, `mouseMoveEvent()`, `mouseReleaseEvent()`).
- `src/ui/crop_overlay.py:31-33, 47-58, 146-183, 224-379, 395-432` defines the existing crop scene item lifecycle and drag handling; ruler should not copy this mouse logic, only coordinate with its cleanup and visibility patterns.
- `src/ui/main_window.py:299-353` builds the center panel and exposes the existing `📏` toolbar button (`btn_measure = QPushButton("📏")`) with no click wiring yet.
- `src/ui/main_window.py:633-643` is the current pan-button state sync; `src/ui/main_window.py:745-814` is the crop deletion/selection reset path; `src/ui/main_window.py:841-853` is the crop-parameter sync back into the canvas.
- `src/ui/main_window.py:1064-1182` owns the current status text pathways (`status_label.setText(...)`, `_set_processing_state(...)`), which is the likely place for final ruler measurement feedback.
- `src/ui/main_window.py:1199-1232` restores overlays after image changes; ruler cleanup on image switch should align with this lifecycle.
- Test coverage gap: there are no direct ruler/canvas interaction tests in the current suite. Closest adjacent coverage is `tests/test_main_startup.py:38-93` (startup/MainWindow instantiation) and `tests/test_folder_explorer.py:1-165` (file-list flow feeding image selection), but neither exercises canvas drag/zoom/crop behavior.

## 2026-04-14TResearch: Qt overlay/text guidance
- Official Qt docs confirm `QGraphicsObject` is the QObject-enabled base for graphics items that need signals/slots/properties; it inherits both `QObject` and `QGraphicsItem`. This fits a passive ruler overlay item that needs state + notifications but should remain embedded in the scene: https://doc.qt.io/qt-6/qgraphicsobject.html
- For text, Qt recommends `QGraphicsSimpleTextItem` for plain text and `QGraphicsTextItem` for richer/advanced text. `QGraphicsTextItem` is a `QGraphicsObject`, while `QGraphicsSimpleTextItem` is lighter and plain-text only: https://doc.qt.io/qt-6/qgraphicstextitem.html and https://doc.qt.io/qt-6/qgraphicssimpletextitem.html
- `ItemIgnoresTransformations` is the key flag for zoom-stable labels; Qt explicitly says it keeps text readable when the view is transformed and keeps the item anchored while ignoring view rotation/zoom/shear: https://doc.qt.io/qt-6/qgraphicsitem.html and Qt source example/tests at https://github.com/qt/qtbase/blob/dev/src/widgets/graphicsview/qgraphicsitem.cpp and https://github.com/qt/qtbase/blob/dev/tests/auto/widgets/graphicsview/qgraphicsitem/tst_qgraphicsitem.cpp
- Coordinate mapping guidance: keep measurement math in scene/image space, map mouse/view points with `QGraphicsView::mapToScene()` / `mapFromScene()` at the view boundary, and use item-level `mapToScene()` / `mapFromScene()` when converting between overlay-item and scene coordinates. Official docs: https://doc.qt.io/qt-6/qgraphicsview.html and https://doc.qt.io/qt-6/qgraphicsitem.html
- For a passive overlay, avoid making the label interactive unless needed; `QGraphicsTextItem` defaults to read-only (`Qt::NoTextInteraction`) and can be left non-interactive. Prefer a dedicated overlay item with `zValue` above the image layer and handle drag logic elsewhere in `ImageCanvas`.

## 2026-04-14TImplementation: Measurement service slice
- Added a new pure service module at `src/services/measurement_service.py` with static methods only, no PyQt imports, and no calibration/unit conversion.
- `MeasurementService.pixel_distance(start_xy, end_xy)` uses Euclidean distance via `math.hypot()` and returns `float`.
- `MeasurementService.format_pixels(distance)` uses Decimal half-up rounding so user-facing labels match pixel expectations like `5.49 -> "5 px"` and `5.5 -> "6 px"`.
- Because `src` is a regular package, `src/services/__init__.py` was required for `src.services.measurement_service` import wiring.
- Tests live in `tests/services/test_measurement_service.py` and cover 3-4-5 distance, symmetry, same-point zero, large values, and rounding boundaries.

## 2026-04-14TImplementation: Passive ruler overlay
- Added `src/ui/ruler_overlay.py` as a passive `QGraphicsObject` scene item with a `QGraphicsLineItem` and `QGraphicsSimpleTextItem` child.
- The label uses `ItemIgnoresTransformations` so it stays readable under zoom, and the overlay stays non-interactive by accepting no mouse buttons.
- `set_bounds(QRectF)` clamps both endpoints into image space before rendering.
- The test fixture must keep the `QGraphicsScene` alive; otherwise Qt deletes the overlay when the scene is garbage-collected.
- Correction: `src.services.measurement_service` import did **not** require changing `src/services/__init__.py`; that earlier note was incorrect.

## 2026-04-14TImplementation: Canvas tool-state foundation
- `ImageCanvas` now owns a scene-level `RulerOverlay` alongside the existing `CropOverlay`, and the canvas itself keeps the single authoritative drag-tool state in `_tool_state` (`none`/`pan`/`crop`/`ruler`).
- Ruler mode is guarded by loaded-image presence; `set_ruler_mode(True)` is a no-op without a pixmap, while `load_image()` clears ruler state and refreshes the overlay bounds from the new image size.
- Switching into crop or pan clears any ruler measurement first, and enabling crop/pan also deactivates the other drag tool so the canvas never has multiple active drag modes at once.

## 2026-04-15TImplementation: Ruler drag lifecycle completion
- `src/ui/image_canvas.py` now routes ruler press/move/release through shared helpers so drag start, clamped scene/image endpoints, transient overlay updates, and final completion all use the same `MeasurementService`-backed path.
- `tests/test_image_canvas_ruler.py` now drives ruler interactions with manual `QMouseEvent` dispatch using `QPointF` viewport positions, which makes the valid-drag and zoom-invariant cases prove the real drag lifecycle instead of relying on integer-only `QTest` helpers.
- The cancelled-short-drag test is reliable only when it creates a sub-1-scene-pixel movement after zoom; using a 1-pixel horizontal viewport drag at 2x zoom keeps the final measured distance below the completion threshold while still emitting drag updates.

## 2026-04-15TRegression Coverage: Repeated/reverse/load cleanup
- Added focused regressions in `tests/test_image_canvas_ruler.py` for repeated ruler drags, reverse-direction symmetry, mid-drag `load_image()` cleanup, and no-image/reset safety.
- The current `ImageCanvas` ruler lifecycle already clears transient overlay state correctly on release and on image loads; the new tests mainly lock that behavior down so future changes do not reintroduce stale visible state.
- Reverse-direction drags share the same rounded pixel result because measurement is computed from endpoint distance, not drag direction.

## 2026-04-15TReview Fixes: Validation follow-up
- The load-image cleanup regression now uses two distinct image filenames so the test actually verifies reloading a different image instead of overwriting the same path.
- `MainWindow.toggle_ruler_mode()` now relies on `_set_ruler_tool_state()` as the single ruler-state sync path instead of redundantly calling `image_canvas.set_ruler_mode()` twice.
