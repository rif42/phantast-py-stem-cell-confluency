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
            'unittest',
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
