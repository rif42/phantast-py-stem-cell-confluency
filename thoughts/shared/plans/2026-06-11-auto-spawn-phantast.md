# Auto-Spawn PHANTAST Node on Image Import

**Goal:** Automatically append a PHANTAST segmentation node to the pipeline whenever a user imports an image (single or folder), loading saved parameters and preventing duplicates.

**Architecture:** Add a `_ensure_phantast_node()` helper to `MainWindow` that checks for an existing PHANTAST node and creates one with persisted parameters if absent. Call this helper from `_create_single_image_node()` and `_create_image_folder_node()` immediately after input node creation.

**Design:** [thoughts/shared/designs/2026-06-11-auto-spawn-phantast-design.md](thoughts/shared/designs/2026-06-11-auto-spawn-phantast-design.md)

---

## Dependency Graph

```
Batch 1 (parallel): 1.1 [modify main_window.py — no deps]
Batch 2 (parallel): 2.1 [tests — depends on 1.1]
```

---

## Batch 1: Implementation (parallel — 1 implementer)

### Task 1.1: Add `_ensure_phantast_node()` and Wire Into Input Node Creation

**File:** `src/ui/main_window.py`
**Test:** `tests/test_main_window_phantast_auto_spawn.py` (created in Batch 2)
**Depends:** none

**What to change:**

1. Add a new private method `_ensure_phantast_node()` after `_create_image_folder_node()` (around line 643).
2. Call `_ensure_phantast_node()` from `_create_single_image_node()` after adding the input node but before `_refresh_pipeline_view()`.
3. Call `_ensure_phantast_node()` from `_create_image_folder_node()` after adding/updating the input node but before `_refresh_pipeline_view()`.

**New helper method to insert:**

```python
    def _ensure_phantast_node(self):
        """Auto-append a PHANTAST node if none exists in the pipeline.

        Loads saved parameters from settings_interface. If the PHANTAST step
        is not registered in STEP_REGISTRY, skips silently.
        """
        # Idempotent check: only add if no phantast node exists
        has_phantast = any(
            str(node.type).lower() == "phantast"
            for node in self.pipeline_controller.pipeline.nodes
        )
        if has_phantast:
            return

        # Defensive check: step must be registered
        try:
            from src.core.steps import STEP_REGISTRY

            step_meta = STEP_REGISTRY.get("phantast")
        except Exception:
            step_meta = None

        if step_meta is None:
            logger.warning("PHANTAST step not found in STEP_REGISTRY; skipping auto-append")
            return

        # Load saved parameters (fallback to empty dict -> step defaults)
        import uuid

        saved_params = {}
        try:
            saved_params = get_node_parameters("phantast")
        except Exception:
            pass  # Fall back to empty parameters

        node = PipelineNode(
            id=str(uuid.uuid4()),
            type="phantast",
            name=step_meta.name.replace("_", " ").title(),
            description=step_meta.description,
            icon=step_meta.icon,
            status="idle",
            enabled=True,
            parameters=saved_params.copy(),
        )
        self.pipeline_controller.add_node(node)
```

**Changes to `_create_single_image_node()` (after line 764, before line 767):**

Insert one line after `self.pipeline_controller.add_node(node)`:

```python
        self.pipeline_controller.add_node(node)
        self._ensure_phantast_node()  # Auto-append PHANTAST if missing

        # Update the pipeline stack view
```

**Changes to `_create_image_folder_node()` (after line 639, before line 642):**

Insert one line after `self.pipeline_controller.add_node(node)` and after `self.pipeline_controller.pipeline_changed.emit()`:

In the `else` branch (new node created, around line 639):
```python
            self.pipeline_controller.add_node(node)
            self._ensure_phantast_node()  # Auto-append PHANTAST if missing

        # Update the pipeline stack view
```

In the `if existing_folder_nodes` branch (existing node updated, around line 627):
```python
            self.pipeline_controller.pipeline_changed.emit()
            self._ensure_phantast_node()  # Auto-append PHANTAST if missing

        # Update the pipeline stack view
```

**Complete edited sections:**

Replace the `_create_image_folder_node` method (lines 589–643) with:

```python
    def _create_image_folder_node(self, folder_path: str):
        """Create an image folder input node in the pipeline.

        Args:
            folder_path: Path to the selected input folder
        """
        import uuid

        absolute_folder_path = os.path.abspath(folder_path)

        # Remove existing single-image input nodes to avoid stale inputs
        existing_single_nodes = [
            node
            for node in list(self.pipeline_controller.pipeline.nodes)
            if node.type == "input_single_image"
        ]
        for node in existing_single_nodes:
            self.pipeline_controller.remove_node(node.id)

        existing_folder_nodes = [
            node
            for node in list(self.pipeline_controller.pipeline.nodes)
            if node.type == "input_image_folder"
        ]

        if existing_folder_nodes:
            active_folder_node = existing_folder_nodes[0]
            for duplicate_node in existing_folder_nodes[1:]:
                self.pipeline_controller.remove_node(duplicate_node.id)

            active_folder_node.name = "Image Folder"
            active_folder_node.description = (
                f"Input: {_truncate_path(absolute_folder_path)}"
            )
            active_folder_node.icon = "📁"
            active_folder_node.status = "idle"
            active_folder_node.enabled = True
            active_folder_node.parameters = {"folder_path": absolute_folder_path}
            self.pipeline_controller.pipeline_changed.emit()
            self._ensure_phantast_node()
        else:
            node = PipelineNode(
                id=str(uuid.uuid4()),
                type="input_image_folder",
                name="Image Folder",
                description=f"Input: {_truncate_path(absolute_folder_path)}",
                icon="📁",
                status="idle",
                enabled=True,
                parameters={"folder_path": absolute_folder_path},
            )
            self.pipeline_controller.add_node(node)
            self._ensure_phantast_node()

        # Update the pipeline stack view
        self._refresh_pipeline_view()
        self._update_run_button_state()
```

Replace the `_create_single_image_node` method (lines 733–768) with:

```python
    def _create_single_image_node(self, file_path: str):
        """Create a single image input node in the pipeline.

        Args:
            file_path: Path to the selected image file
        """
        import os
        import uuid

        # Remove existing folder/image input nodes to avoid stale inputs
        existing_input_nodes = [
            node
            for node in list(self.pipeline_controller.pipeline.nodes)
            if node.type in {"input_single_image", "input_image_folder"}
        ]

        for node in existing_input_nodes:
            self.pipeline_controller.remove_node(node.id)

        # Create new input node
        filename = os.path.basename(file_path)
        node = PipelineNode(
            id=str(uuid.uuid4()),
            type="input_single_image",
            name="Single Image",
            description=f"Input: {_truncate_path(filename)}",
            icon="🖼️",
            status="idle",
            enabled=True,
            parameters={"file_path": file_path},
        )
        self.pipeline_controller.add_node(node)
        self._ensure_phantast_node()

        # Update the pipeline stack view
        self._refresh_pipeline_view()
        self._update_run_button_state()
```

**Verify:** `python -c "from src.ui.main_window import MainWindow; print('Import OK')"`
**Commit:** `feat(ui): auto-append PHANTAST node on image import`

---

## Batch 2: Tests (parallel — 1 implementer)

### Task 2.1: Add PHANTAST Auto-Spawn Tests

**File:** `tests/test_main_window_phantast_auto_spawn.py`
**Depends:** 1.1

**What to create:** A pytest module that tests `_ensure_phantast_node()` and the integration with `_create_single_image_node()` / `_create_image_folder_node()`.

```python
"""Tests for PHANTAST node auto-spawning on image import."""

import sys
from pathlib import Path
from unittest.mock import patch, MagicMock

import pytest
from PyQt6.QtGui import QColor, QImage
from PyQt6.QtWidgets import QApplication

sys.path.append(str(Path(__file__).resolve().parents[1]))

from src.ui.main_window import MainWindow
from src.models.pipeline_model import PipelineNode


@pytest.fixture(scope="session")
def qapp():
    """Create QApplication for MainWindow integration tests."""
    app = QApplication.instance()
    if app is None:
        app = QApplication([])
    yield app


def _create_test_image(tmp_path: Path, width: int = 64, height: int = 48) -> Path:
    image = QImage(width, height, QImage.Format.Format_ARGB32)
    image.fill(QColor("#ffffff"))
    path = tmp_path / "test-image.png"
    assert image.save(str(path))
    return path


def _create_test_folder(tmp_path: Path) -> Path:
    folder = tmp_path / "test-folder"
    folder.mkdir()
    image = QImage(64, 48, QImage.Format.Format_ARGB32)
    image.fill(QColor("#ffffff"))
    assert image.save(str(folder / "img1.png"))
    assert image.save(str(folder / "img2.png"))
    return folder


class TestEnsurePhantastNode:
    """Unit-style tests for _ensure_phantast_node."""

    def test_adds_phantast_when_pipeline_empty(self, qapp):
        window = MainWindow()
        assert len(window.pipeline_controller.pipeline.nodes) == 0

        window._ensure_phantast_node()

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert len(nodes) == 1
        assert nodes[0].type == "phantast"
        window.close()

    def test_skips_when_phantast_already_exists(self, qapp):
        window = MainWindow()
        # Manually add a phantast node with custom params
        import uuid

        existing = PipelineNode(
            id=str(uuid.uuid4()),
            type="phantast",
            name="PHANTAST",
            description="Existing",
            icon="🔬",
            status="idle",
            enabled=True,
            parameters={"sigma": 12.0},
        )
        window.pipeline_controller.add_node(existing)

        window._ensure_phantast_node()

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert len(nodes) == 1
        assert nodes[0].parameters.get("sigma") == 12.0
        window.close()

    def test_uses_saved_parameters(self, qapp):
        window = MainWindow()
        saved_params = {"sigma": 9.5, "epsilon": 0.1}

        with patch("src.ui.main_window.get_node_parameters", return_value=saved_params):
            window._ensure_phantast_node()

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert len(nodes) == 1
        assert nodes[0].parameters == saved_params
        window.close()

    def test_fallback_to_empty_params_on_settings_error(self, qapp):
        window = MainWindow()

        with patch(
            "src.ui.main_window.get_node_parameters",
            side_effect=RuntimeError("not initialized"),
        ):
            window._ensure_phantast_node()

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert len(nodes) == 1
        assert nodes[0].parameters == {}
        window.close()

    def test_idempotent_multiple_calls(self, qapp):
        window = MainWindow()

        window._ensure_phantast_node()
        window._ensure_phantast_node()
        window._ensure_phantast_node()

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert len(nodes) == 1
        assert nodes[0].type == "phantast"
        window.close()

    def test_skips_when_step_not_in_registry(self, qapp):
        window = MainWindow()

        with patch.dict("src.core.steps.STEP_REGISTRY", {}, clear=True):
            window._ensure_phantast_node()

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert len(nodes) == 0
        window.close()


class TestCreateSingleImageNode:
    """Integration tests for single-image import."""

    def test_creates_input_and_phantast_nodes(self, qapp, tmp_path):
        window = MainWindow()
        image_path = _create_test_image(tmp_path)

        window._create_single_image_node(str(image_path))

        nodes = list(window.pipeline_controller.pipeline.nodes)
        types = [n.type for n in nodes]
        assert "input_single_image" in types
        assert "phantast" in types
        window.close()

    def test_preserves_existing_phantast_on_reimport(self, qapp, tmp_path):
        window = MainWindow()
        image_path = _create_test_image(tmp_path)

        # First import
        window._create_single_image_node(str(image_path))
        first_phantast = next(
            n for n in window.pipeline_controller.pipeline.nodes if n.type == "phantast"
        )
        first_id = first_phantast.id
        first_phantast.parameters["sigma"] = 15.0

        # Re-import a different image
        image2 = QImage(64, 48, QImage.Format.Format_ARGB32)
        image2.fill(QColor("#000000"))
        image2_path = tmp_path / "test-image-2.png"
        image2.save(str(image2_path))

        window._create_single_image_node(str(image2_path))

        phantast_nodes = [
            n for n in window.pipeline_controller.pipeline.nodes if n.type == "phantast"
        ]
        assert len(phantast_nodes) == 1
        assert phantast_nodes[0].id == first_id
        assert phantast_nodes[0].parameters.get("sigma") == 15.0
        window.close()

    def test_removes_previous_input_nodes(self, qapp, tmp_path):
        window = MainWindow()
        image_path = _create_test_image(tmp_path)

        window._create_single_image_node(str(image_path))
        window._create_single_image_node(str(image_path))

        input_nodes = [
            n
            for n in window.pipeline_controller.pipeline.nodes
            if n.type == "input_single_image"
        ]
        assert len(input_nodes) == 1
        window.close()


class TestCreateImageFolderNode:
    """Integration tests for folder import."""

    def test_creates_folder_input_and_phantast_nodes(self, qapp, tmp_path):
        window = MainWindow()
        folder_path = _create_test_folder(tmp_path)

        window._create_image_folder_node(str(folder_path))

        nodes = list(window.pipeline_controller.pipeline.nodes)
        types = [n.type for n in nodes]
        assert "input_image_folder" in types
        assert "phantast" in types
        window.close()

    def test_preserves_existing_phantast_when_updating_folder(self, qapp, tmp_path):
        window = MainWindow()
        folder1 = _create_test_folder(tmp_path)
        folder2 = _create_test_folder(tmp_path / "other")

        # First folder import
        window._create_image_folder_node(str(folder1))
        first_phantast = next(
            n for n in window.pipeline_controller.pipeline.nodes if n.type == "phantast"
        )
        first_id = first_phantast.id
        first_phantast.parameters["epsilon"] = 0.2

        # Second folder import (updates existing folder node)
        window._create_image_folder_node(str(folder2))

        phantast_nodes = [
            n for n in window.pipeline_controller.pipeline.nodes if n.type == "phantast"
        ]
        assert len(phantast_nodes) == 1
        assert phantast_nodes[0].id == first_id
        assert phantast_nodes[0].parameters.get("epsilon") == 0.2
        window.close()

    def test_removes_single_image_node_when_importing_folder(self, qapp, tmp_path):
        window = MainWindow()
        image_path = _create_test_image(tmp_path)
        folder_path = _create_test_folder(tmp_path)

        # Import single image first
        window._create_single_image_node(str(image_path))
        assert any(n.type == "input_single_image" for n in window.pipeline_controller.pipeline.nodes)

        # Then import folder
        window._create_image_folder_node(str(folder_path))

        nodes = list(window.pipeline_controller.pipeline.nodes)
        assert not any(n.type == "input_single_image" for n in nodes)
        assert any(n.type == "input_image_folder" for n in nodes)
        assert any(n.type == "phantast" for n in nodes)
        window.close()
```

**Verify:** `pytest tests/test_main_window_phantast_auto_spawn.py -v`
**Commit:** `test(ui): add PHANTAST auto-spawn coverage`

---

## Implementation Notes for Executor

### Why these decisions were made

1. **Placement in `MainWindow` (UI layer):** The design specifies this because `MainWindow` already orchestrates the input node → pipeline flow. Adding the auto-spawn here is the minimal change with the lowest risk of side effects. The controller's `add_node()` remains unchanged.

2. **Calling `_ensure_phantast_node()` before `_refresh_pipeline_view()`:** This ensures the PHANTAST node is already in the pipeline when the UI re-renders, so the `PipelineStackWidget` shows both nodes with the connecting line in a single refresh.

3. **Calling `_ensure_phantast_node()` in both branches of `_create_image_folder_node()`:** Whether we're updating an existing folder node or creating a new one, we still want to ensure PHANTAST is present. The idempotent check prevents duplicates in both cases.

4. **Using `get_node_parameters("phantast")` with try/except:** The settings interface can raise `RuntimeError` if not initialized (e.g., in tests or CLI contexts). We swallow this and fall back to empty parameters, which lets the step use its own defaults.

5. **Checking `STEP_REGISTRY` defensively:** If the PHANTAST step module fails to load or is unregistered, we skip auto-append and log a warning rather than crashing.

6. **Preserving existing PHANTAST parameters on re-import:** The idempotent check (`any(node.type == "phantast")`) means re-importing an image never overwrites an existing PHANTAST node's parameters. This satisfies the "preserve parameters" constraint.

7. **No changes to `handle_add_step()`:** The manual "Add" button flow remains untouched. Users can still add PHANTAST manually if they somehow delete the auto-spawned one. The existing duplicate guard in `handle_add_step()` continues to work.

### Verification checklist (run by executor)

- [ ] `python -c "from src.ui.main_window import MainWindow; print('Import OK')"` passes
- [ ] `pytest tests/test_main_window_phantast_auto_spawn.py -v` passes
- [ ] `pytest tests/test_main_window_ruler.py -v` passes (regression check)
- [ ] `pytest tests/ -v` passes (full suite)
- [ ] Manual smoke test: open single image → pipeline shows `[Single Image] → [PHANTAST]`
- [ ] Manual smoke test: open folder → pipeline shows `[Image Folder] → [PHANTAST]`
- [ ] Manual regression test: open image A → tune PHANTAST params → open image B → params preserved
- [ ] Manual regression test: delete PHANTAST node → open image C → new PHANTAST node auto-spawns with saved params
