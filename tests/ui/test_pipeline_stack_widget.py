"""Tests for PipelineStackWidget node selection styling."""

import pytest
from PyQt6.QtWidgets import QApplication, QWidgetAction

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


def test_add_menu_category_headers_are_parented_to_menu(qapp, qtbot):
    """Category header widgets must be parented to the QMenu so sections render."""
    original_loader = PipelineStackWidget._load_available_nodes

    def fake_load(self):
        self.available_nodes = [
            {
                "type": "clahe",
                "name": "Clahe",
                "description": "",
                "icon": "⚙️",
                "category": "image_processing",
            },
            {
                "type": "phantast",
                "name": "Phantast",
                "description": "",
                "icon": "🔬",
                "category": "segmentation",
            },
        ]
        self._type_to_category = {
            "clahe": "image_processing",
            "phantast": "segmentation",
        }

    PipelineStackWidget._load_available_nodes = fake_load
    try:
        widget = PipelineStackWidget()
    finally:
        PipelineStackWidget._load_available_nodes = original_loader

    qtbot.addWidget(widget)

    header_actions = [
        action
        for action in widget.add_menu.actions()
        if isinstance(action, QWidgetAction)
    ]
    assert len(header_actions) >= 2, "Expected at least two category header actions"

    for header_action in header_actions:
        header_widget = header_action.defaultWidget()
        assert header_widget is not None
        assert header_widget.parent() is widget.add_menu, (
            "Category header must be parented to the QMenu"
        )
        assert not header_action.isEnabled(), (
            "Category header action should be disabled"
        )


def test_add_menu_shows_both_categories(qapp, qtbot):
    """Both IMAGE PROCESSING and SEGMENTATION category headers should be present."""
    original_loader = PipelineStackWidget._load_available_nodes

    def fake_load(self):
        self.available_nodes = [
            {
                "type": "clahe",
                "name": "Clahe",
                "description": "",
                "icon": "⚙️",
                "category": "image_processing",
            },
            {
                "type": "phantast",
                "name": "Phantast",
                "description": "",
                "icon": "🔬",
                "category": "segmentation",
            },
        ]
        self._type_to_category = {
            "clahe": "image_processing",
            "phantast": "segmentation",
        }

    PipelineStackWidget._load_available_nodes = fake_load
    try:
        widget = PipelineStackWidget()
    finally:
        PipelineStackWidget._load_available_nodes = original_loader

    qtbot.addWidget(widget)

    header_texts = [
        action.defaultWidget().text().strip()
        for action in widget.add_menu.actions()
        if isinstance(action, QWidgetAction) and action.defaultWidget() is not None
    ]
    assert any("IMAGE PROCESSING" in text for text in header_texts)
    assert any("SEGMENTATION" in text for text in header_texts)
