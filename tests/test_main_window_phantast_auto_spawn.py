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
    folder.mkdir(parents=True)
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
