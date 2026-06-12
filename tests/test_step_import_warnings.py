"""Tests for step import failure accumulation and surfacing."""

import builtins
import importlib

import pytest


def test_step_import_failures_are_accumulated_and_warned():
    """Failed built-in step imports are appended to STEP_IMPORT_FAILURES and warned."""
    import src.core.steps as steps_mod

    original_failures = list(steps_mod.STEP_IMPORT_FAILURES)
    original_registry = dict(steps_mod.STEP_REGISTRY)
    steps_mod.STEP_IMPORT_FAILURES.clear()

    real_import = builtins.__import__

    def fake_import(name, *args, **kwargs):
        fromlist = kwargs.get("fromlist") or (args[2] if len(args) >= 3 else ())
        level = kwargs.get("level") or (args[3] if len(args) >= 4 else 0)
        if name == "src.core.steps.phantast_step" or (
            level > 0 and fromlist and "phantast_step" in fromlist
        ):
            raise ImportError("simulated PHANTAST import failure")
        return real_import(name, *args, **kwargs)

    builtins.__import__ = fake_import
    try:
        with pytest.warns(RuntimeWarning, match="phantast_step"):
            importlib.reload(steps_mod)

        failures = steps_mod.get_step_import_failures()
        assert any("phantast_step" in failure for failure in failures)
        assert any(
            "simulated PHANTAST import failure" in failure for failure in failures
        )
    finally:
        builtins.__import__ = real_import
        steps_mod.STEP_IMPORT_FAILURES[:] = original_failures
        steps_mod.STEP_REGISTRY.clear()
        steps_mod.STEP_REGISTRY.update(original_registry)
