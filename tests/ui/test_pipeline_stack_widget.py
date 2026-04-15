"""Tests for PipelineStackWidget node selection styling."""

import pytest
from PyQt6.QtWidgets import QApplication

from src.ui.pipeline_stack_widget import PipelineStackWidget, PipelineNodeWidget


@pytest.fixture(scope="session")
def qapp():
    """Create QApplication for pipeline widget tests."""
    app = QApplication.instance()
    if app is None:
        app = QApplication([])
    yield app


def test_selected_process_node_has_green_outline(qapp, qtbot):
    """Selected process node should have green border and tint."""
    widget = PipelineStackWidget()
    qtbot.addWidget(widget)

    widget.pipeline = {
        "nodes": [
            {
                "id": "n1",
                "type": "clahe",
                "name": "CLAHE",
                "category": "image_processing",
                "enabled": True,
                "icon": "⚙️",
            },
        ]
    }
    widget.active_node_id = "n1"
    widget.render_nodes()

    # Find the node widget for n1
    node_widget = None
    for i in range(widget.nodes_inner_layout.count()):
        item = widget.nodes_inner_layout.itemAt(i)
        if item is None:
            continue
        w = item.widget()
        if w is not None and isinstance(w, PipelineNodeWidget) and w.node_id == "n1":
            node_widget = w
            break

    assert node_widget is not None, "Could not find PipelineNodeWidget for n1"

    style = node_widget.styleSheet()
    assert "border: 4px solid #00B884" in style
    assert "background-color: rgba(0, 184, 132, 0.12)" in style


def test_unselected_process_node_does_not_have_green_outline(qapp, qtbot):
    """Unselected process node should not have green border or tint."""
    widget = PipelineStackWidget()
    qtbot.addWidget(widget)

    widget.pipeline = {
        "nodes": [
            {
                "id": "n1",
                "type": "clahe",
                "name": "CLAHE",
                "category": "image_processing",
                "enabled": True,
                "icon": "⚙️",
            },
            {
                "id": "n2",
                "type": "clahe",
                "name": "CLAHE 2",
                "category": "image_processing",
                "enabled": True,
                "icon": "⚙️",
            },
        ]
    }
    widget.active_node_id = "n1"
    widget.render_nodes()

    # Find the unselected node widget for n2
    node_widget = None
    for i in range(widget.nodes_inner_layout.count()):
        item = widget.nodes_inner_layout.itemAt(i)
        if item is None:
            continue
        w = item.widget()
        if w is not None and isinstance(w, PipelineNodeWidget) and w.node_id == "n2":
            node_widget = w
            break

    assert node_widget is not None, "Could not find PipelineNodeWidget for n2"

    style = node_widget.styleSheet()
    assert "border: 4px solid #00B884" not in style
    assert "background-color: rgba(0, 184, 132, 0.12)" not in style
