"""
Tests for build configuration files.

These tests validate that PhantastLab.spec and build_optimized.bat
are correctly configured for bundling VC runtime DLLs.
"""

import os
import sys

import pytest


PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class TestPhantastLabSpec:
    """Test that PhantastLab.spec is correctly configured."""

    def test_spec_file_exists(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        assert os.path.isfile(spec_path), f"Spec file not found: {spec_path}"

    def test_spec_contains_vc_runtime_collection(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'def collect_vc_runtime_dlls()' in content, (
            "Spec should define collect_vc_runtime_dlls function"
        )
        assert 'vcruntime140.dll' in content, (
            "Spec should reference vcruntime140.dll"
        )
        assert 'msvcp140.dll' in content, (
            "Spec should reference msvcp140.dll"
        )
        assert 'vcruntime140_1.dll' in content, (
            "Spec should reference vcruntime140_1.dll"
        )
        assert 'msvcp140_1.dll' in content, (
            "Spec should reference msvcp140_1.dll"
        )
        assert 'binaries=collect_vc_runtime_dlls()' in content, (
            "binaries parameter should be set to collect_vc_runtime_dlls()"
        )

    def test_spec_preserves_existing_hiddenimports(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        expected_imports = [
            'src.services.hw_fingerprint',
            'src.services.startup_validator',
            'src.services.state_manager',
            'src.services.auth_signature',
            'src.services.encoding_utils',
            'machineid',
        ]
        for imp in expected_imports:
            assert imp in content, f"Hidden import {imp} should be preserved"

    def test_spec_does_not_list_builtin_step_hiddenimports(self):
        """Built-in step modules are now statically imported; hiddenimports are not required."""
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        builtin_step_imports = [
            'src.core.steps.phantast_step',
            'src.core.steps.saturation_step',
            'src.core.steps.clahe_step',
            'src.core.steps.grayscale_step',
            'src.core.steps.crop_step',
        ]
        for imp in builtin_step_imports:
            assert imp not in content, (
                f"Built-in step {imp} should not appear in hiddenimports; "
                "it is statically imported from src.core.steps.__init__"
            )

    def test_spec_collects_skimage_measure_submodules(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert "collect_submodules('skimage.measure'" in content, (
            "Spec should explicitly collect skimage.measure submodules for the PHANTAST step"
        )
        assert ".tests' not in name" in content, (
            "Spec should exclude test submodules to avoid pulling unittest into the bundle"
        )

    def test_spec_collects_scipy_ndimage_submodules(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert "collect_submodules('scipy.ndimage'" in content, (
            "Spec should explicitly collect scipy.ndimage submodules for the PHANTAST step"
        )

    def test_spec_preserves_existing_excludes(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        expected_excludes = [
            'matplotlib',
            'tkinter',
            'PySide6',
            'torch',
            'tensorflow',
            'pandas',
            'sklearn',
            'IPython',
            'pytest',
        ]
        for exc in expected_excludes:
            assert exc in content, f"Exclude {exc} should be preserved"

    def test_spec_preserves_noarchive_and_optimize(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'noarchive=True' in content, "noarchive=True should be preserved"
        assert 'optimize=2' in content, "optimize=2 should be preserved"

    @pytest.mark.skipif(sys.platform != 'win32', reason='Windows-only test')
    def test_spec_strip_disabled_on_windows(self):
        """strip=True requires the Unix strip utility, which is not available on Windows."""
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'strip=False' in content, (
            "strip must be False on Windows to avoid FileNotFoundError for missing 'strip' tool"
        )

    def test_spec_upx_excludes_vc_runtimes(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'vcruntime140.dll' in content, (
            "vcruntime140.dll should be in upx_exclude"
        )

    def test_spec_datas_preserved(self):
        spec_path = os.path.join(PROJECT_ROOT, 'PhantastLab.spec')
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert "('phantast_confluency_corrected.py', '.')" in content, (
            "phantast_confluency_corrected.py datas entry should be preserved"
        )


class TestBuildOptimizedBat:
    """Test that build_optimized.bat uses the spec file correctly."""

    def test_build_script_exists(self):
        bat_path = os.path.join(PROJECT_ROOT, 'build_optimized.bat')
        assert os.path.isfile(bat_path), f"Build script not found: {bat_path}"

    def test_build_script_uses_spec_file(self):
        bat_path = os.path.join(PROJECT_ROOT, 'build_optimized.bat')
        with open(bat_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'PhantastLab.spec' in content, (
            "Build script should reference PhantastLab.spec"
        )
        assert 'python -m PyInstaller PhantastLab.spec --clean' in content, (
            "Build script should call pyinstaller with the spec file"
        )

    def test_build_script_removes_cli_flags(self):
        bat_path = os.path.join(PROJECT_ROOT, 'build_optimized.bat')
        with open(bat_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert '--noconsole' not in content, (
            "Build script should not use CLI --noconsole (moved to spec)"
        )
        assert '--onefile' not in content, (
            "Build script should not use CLI --onefile (moved to spec)"
        )
        assert '--exclude-module' not in content, (
            "Build script should not use CLI --exclude-module (moved to spec)"
        )
        assert '--add-data' not in content, (
            "Build script should not use CLI --add-data (moved to spec)"
        )

    def test_build_script_has_pre_build_check(self):
        bat_path = os.path.join(PROJECT_ROOT, 'build_optimized.bat')
        with open(bat_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'Verifying PyInstaller installation' in content, (
            "Build script should verify PyInstaller is installed"
        )

    def test_build_script_has_smoke_test(self):
        bat_path = os.path.join(PROJECT_ROOT, 'build_optimized.bat')
        with open(bat_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'smoke test' in content.lower(), (
            "Build script should include a smoke test"
        )
        assert 'PhantastLab.exe' in content, (
            "Smoke test should reference the executable"
        )
        assert 'tasklist' in content, (
            "Smoke test should use tasklist to check process status"
        )


class TestRequirementsBuildTxt:
    """Test that requirements_build.txt includes all runtime deps."""

    def test_build_requirements_includes_machineid(self):
        req_path = os.path.join(PROJECT_ROOT, 'requirements_build.txt')
        with open(req_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'py-machineid' in content, (
            "requirements_build.txt must include py-machineid (imported as 'machineid')"
        )

    def test_build_requirements_includes_requests(self):
        req_path = os.path.join(PROJECT_ROOT, 'requirements_build.txt')
        with open(req_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'requests' in content, (
            "requirements_build.txt must include requests (used by license_check.py)"
        )


class TestStepRegistryBootstrap:
    """Test that the step registry uses static built-in imports."""

    def test_step_registry_uses_static_built_in_imports(self):
        init_path = os.path.join(PROJECT_ROOT, 'src', 'core', 'steps', '__init__.py')
        with open(init_path, 'r', encoding='utf-8') as f:
            content = f.read()

        expected_imports = [
            'from . import clahe_step',
            'from . import grayscale_step',
            'from . import crop_step',
            'from . import phantast_step',
            'from . import saturation_step',
        ]
        for imp in expected_imports:
            assert imp in content, (
                f"Step registry should statically import built-in step module: {imp}"
            )

    def test_step_registry_does_not_use_importlib_for_built_ins(self):
        init_path = os.path.join(PROJECT_ROOT, 'src', 'core', 'steps', '__init__.py')
        with open(init_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'importlib' not in content, (
            "Step registry should not use importlib for built-in step discovery; "
            "built-ins must be statically imported so PyInstaller can trace them"
        )
        assert 'importlib.import_module' not in content, (
            "Step registry should not dynamically import built-in step modules"
        )

    def test_step_registry_warns_on_failed_step_import(self):
        init_path = os.path.join(PROJECT_ROOT, 'src', 'core', 'steps', '__init__.py')
        with open(init_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert 'warnings.warn' in content, (
            "Step registry should warn when a step fails to import instead of failing silently"
        )
        assert 'Failed to import pipeline step module' in content, (
            "Step registry warning should identify the failed step module"
        )

    def test_step_registry_lists_builtin_steps(self):
        init_path = os.path.join(PROJECT_ROOT, 'src', 'core', 'steps', '__init__.py')
        with open(init_path, 'r', encoding='utf-8') as f:
            content = f.read()

        assert '_STEP_MODULES' in content, (
            "Step registry should maintain an explicit list of built-in step modules"
        )
        for step in ['clahe_step', 'grayscale_step', 'crop_step', 'phantast_step', 'saturation_step']:
            assert step in content, f"Built-in step {step} should be listed"

    def test_all_builtin_steps_are_registered(self):
        """Runtime check that importing src.core.steps registers all built-in steps."""
        sys.path.insert(0, PROJECT_ROOT)
        try:
            # Importing the package triggers step registration.
            from src.core.steps import list_steps

            expected_steps = {'clahe', 'grayscale', 'crop', 'phantast', 'saturation'}
            registered = set(list_steps())
            missing = expected_steps - registered
            assert not missing, f"Missing built-in steps in registry: {missing}"
        finally:
            sys.path.remove(PROJECT_ROOT)


class TestVcRuntimeAvailability:
    """Test that VC runtime DLLs are discoverable on the build machine."""

    @pytest.mark.skipif(sys.platform != 'win32', reason='Windows-only test')
    def test_at_least_one_vc_runtime_dll_found(self):
        """At least some VC runtime DLLs should be present on a Windows build host."""
        dll_names = [
            'vcruntime140.dll',
            'msvcp140.dll',
            'vcruntime140_1.dll',
            'msvcp140_1.dll',
        ]
        search_paths = [
            os.path.join(sys.prefix, 'DLLs'),
            os.path.join(sys.prefix, 'Library', 'bin'),
            r'C:\Windows\System32',
            r'C:\Windows\SysWOW64',
        ]

        found_any = False
        for dll in dll_names:
            for sp in search_paths:
                if os.path.isfile(os.path.join(sp, dll)):
                    found_any = True
                    break
            if found_any:
                break

        assert found_any, (
            "No VC runtime DLLs found on Windows system — build machine may be misconfigured"
        )
