"""
pytest configuration for tests/conftest.py

Provides sys.path bootstrapping to ensure all tests can import from src/
"""

import sys
import os

# Ensure project root is in sys.path for all tests
_project_root = os.path.dirname(os.path.abspath(__file__))
if _project_root not in sys.path:
    sys.path.insert(0, _project_root)

# Also add parent directory (project root)
_parent = os.path.dirname(_project_root)
if _parent not in sys.path:
    sys.path.insert(0, _parent)
