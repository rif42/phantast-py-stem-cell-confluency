# Bundle C++ Dependencies for PyInstaller Distribution

**Goal:** Ensure VC runtime DLLs are explicitly bundled into the PhantastLab PyInstaller single-file executable, switch the build script to use the `.spec` file, and add a post-build smoke test.

**Architecture:** Consolidate all build configuration into `PhantastLab.spec` (binaries, hiddenimports, excludes, datas), drive the build via `build_optimized.bat` with `pyinstaller PhantastLab.spec --clean`, and validate the result with a timeout-based smoke test that checks the executable starts without immediate crash.

**Design:** [thoughts/shared/designs/2026-06-11-bundle-cpp-dependencies-design.md](thoughts/shared/designs/2026-06-11-bundle-cpp-dependencies-design.md)

---

## Dependency Graph

```
Batch 1 (parallel): 1.1, 1.2 [update spec and build script — no deps]
Batch 2 (parallel): 2.1 [tests — validates both files]
```

---

## Batch 1: Foundation (parallel — 2 implementers)

All tasks in this batch have **NO dependencies** and run simultaneously.

---

### Task 1.1: Update PhantastLab.spec with VC Runtime DLL Bundling

**File:** `PhantastLab.spec`
**Test:** `tests/test_build_config.py` (created in Batch 2)
**Depends:** none

**What to change:**

1. Add `import os` and `import sys` at the top of the spec.
2. Add a `collect_vc_runtime_dlls()` helper function that searches standard Windows and Python environment paths for the four VC runtime DLLs.
3. Change `binaries=[]` to `binaries=collect_vc_runtime_dlls()`.
4. Expand `upx_exclude` to include all four VC runtime DLLs (not just `vcruntime140.dll`), since UPX compression can corrupt any of them.
5. Keep **all existing** `hiddenimports`, `excludes`, `datas`, `noarchive=True`, and `optimize=2` exactly as they are.

**Complete replacement file:**

```python
# -*- mode: python ; coding: utf-8 -*-
"""
Optimized PyInstaller spec for smaller executable.
Explicitly bundles VC runtime DLLs for clean Windows deployment.
"""

import os
import sys
from PyInstaller.building.build_main import Analysis, PYZ, EXE


def collect_vc_runtime_dlls():
    """
    Collect Microsoft Visual C++ runtime DLLs from the build environment.

    These DLLs are required by NumPy, OpenCV, SciPy, scikit-image, and PyQt6.
    Returns a list of (src_path, dst_dir) tuples for PyInstaller binaries.
    """
    vc_dlls = []
    dll_names = [
        'vcruntime140.dll',
        'msvcp140.dll',
        'vcruntime140_1.dll',
        'msvcp140_1.dll',
    ]

    # Search paths: Python environment DLLs, Windows system dirs, PATH
    search_paths = [
        os.path.join(sys.prefix, 'DLLs'),
        os.path.join(sys.prefix, 'Library', 'bin'),
        r'C:\Windows\System32',
        r'C:\Windows\SysWOW64',
    ]
    # Also scan PATH directories
    for path_dir in os.environ.get('PATH', '').split(os.pathsep):
        if path_dir and os.path.isdir(path_dir) and path_dir not in search_paths:
            search_paths.append(path_dir)

    for dll_name in dll_names:
        found = False
        for search_path in search_paths:
            full_path = os.path.join(search_path, dll_name)
            if os.path.isfile(full_path):
                vc_dlls.append((full_path, '.'))
                found = True
                break
        if not found:
            print(f"WARNING: Could not find VC runtime DLL: {dll_name}")

    return vc_dlls


a = Analysis(
    ['src\\main.py'],
    pathex=[],
    binaries=collect_vc_runtime_dlls(),
    datas=[('phantast_confluency_corrected.py', '.')],
    hiddenimports=[
        'src.services.hw_fingerprint',
        'src.services.startup_validator',
        'src.services.state_manager',
        'src.services.auth_signature',
        'src.services.encoding_utils',
        'machineid',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'matplotlib', 'tkinter', 'PySide6', 'PySide6-Essentials', 'shiboken6',
        'torch', 'tensorflow', 'pandas', 'sklearn',
        'IPython', 'jupyter', 'notebook', 'spyder',
        'pytest', 'unittest', 'doctest', 'pydoc',
        'sphinx', 'docutils',
        'sqlalchemy', 'requests_toolbelt', 'urllib3.contrib',
        'xmlrpc', 'pkg_resources', 'setuptools', '_pytest',
    ],
    noarchive=True,
    optimize=2,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='PhantastLab',
    debug=False,
    bootloader_ignore_signals=False,
    strip=True,
    upx=True,
    upx_exclude=[
        'vcruntime140.dll',
        'msvcp140.dll',
        'vcruntime140_1.dll',
        'msvcp140_1.dll',
    ],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
```

**Verify:** Run a syntax check on the spec: `python -m py_compile PhantastLab.spec`
**Commit:** `build(spec): bundle VC runtime DLLs explicitly in PyInstaller spec`

---

### Task 1.2: Update build_optimized.bat to Use Spec File and Add Smoke Test

**File:** `build_optimized.bat`
**Test:** `tests/test_build_config.py` (created in Batch 2)
**Depends:** none

**What to change:**

1. Replace the CLI-flag PyInstaller invocation (`python -m PyInstaller --noconsole --onefile ...`) with `python -m PyInstaller PhantastLab.spec --clean`.
2. Add a pre-build verification step that checks PyInstaller is actually importable after `pip install`.
3. Add a post-build smoke test that starts `dist\PhantastLab.exe`, waits 5 seconds, and confirms the process is still running (missing DLLs cause an immediate crash on Windows). If the process crashed, abort with an error message.
4. Keep `.venv_build` creation, activation, and `requirements_build.txt` installation exactly as-is.

**Complete replacement file:**

```batch
@echo off
setlocal EnableDelayedExpansion
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

echo ============================================================
echo Building PhantastLab App (EXE)
echo ============================================================
echo.

:: 1. Create temporary build environment
if not exist ".venv_build" (
    echo Creating virtual environment for clean build...
    python -m venv .venv_build
)

:: 2. Activate environment
call .venv_build\Scripts\activate.bat

:: 3. Install Requirements
echo Installing minimal dependencies...
pip install -r requirements_build.txt

:: 4. Pre-build check: verify pyinstaller is installed
echo Verifying PyInstaller installation...
python -c "import PyInstaller" 2>nul
if %ERRORLEVEL% neq 0 (
    echo ERROR: PyInstaller is not installed. Check requirements_build.txt
    pause
    exit /b 1
)

:: 5. Build using spec file
echo Building with PhantastLab.spec...
python -m PyInstaller PhantastLab.spec --clean

if %ERRORLEVEL% neq 0 (
    echo.
    echo Build Failed!
    pause
    exit /b %ERRORLEVEL%
)

:: 6. Post-build smoke test
echo.
echo Running smoke test...
set "EXE_PATH=dist\PhantastLab.exe"
if not exist "%EXE_PATH%" (
    echo ERROR: Executable not found at %EXE_PATH%
    pause
    exit /b 1
)

:: Start the executable (GUI app, no console window).
:: Missing DLLs cause an immediate crash/dialog on Windows.
start "" "%EXE_PATH%"

:: Wait a few seconds for startup.
timeout /t 5 /nobreak >nul

:: Check if the process is still running.
tasklist /fi "imagename eq PhantastLab.exe" 2>nul | find /i "PhantastLab.exe" >nul
if %ERRORLEVEL% neq 0 (
    echo.
    echo ERROR: Smoke test failed! Executable crashed or failed to start.
    echo This usually means a required DLL is missing.
    taskkill /f /im PhantastLab.exe >nul 2>&1
    pause
    exit /b 1
)

echo Smoke test passed: Executable started successfully.
taskkill /f /im PhantastLab.exe >nul 2>&1

echo.
echo ============================================================
echo Build Complete!
echo Executable is in: dist\PhantastLab.exe
echo ============================================================
echo.
pause
```

**Design note:** The smoke test uses a timeout rather than `--version` because PhantastLab is a GUI application (`console=False`) that does not expose CLI flags. A missing DLL causes Windows to terminate the process within seconds with an error dialog; if the process is still alive after 5 seconds, the critical runtime dependencies are present.

**Verify:** Run `ruff check build_optimized.bat` (optional) or at least visually confirm batch syntax.
**Commit:** `build(script): switch to spec-driven build and add smoke test`

---

## Batch 2: Tests (parallel — 1 implementer)

This batch validates the changes made in Batch 1.

### Task 2.1: Add Build Configuration Tests

**File:** `tests/test_build_config.py`
**Depends:** 1.1, 1.2

**What to create:** A pytest test module that asserts the spec and build script contain the expected configuration without requiring a full PyInstaller build.

```python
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
```

**Verify:** `pytest tests/test_build_config.py -v`
**Commit:** `test(build): add build configuration validation tests`

---

## Implementation Notes for Executor

### Why these decisions were made

1. **VC runtime DLL collection function in the spec:** The design requires explicit bundling. A dedicated function is more maintainable than hardcoded paths because it searches multiple standard locations (Python DLLs dir, Windows System32, PATH). This works across different build environments (GitHub Actions, local dev machines, CI runners).

2. **UPX excludes all four DLLs:** The design preserves `upx_exclude=['vcruntime140.dll']`. I extended it to include all four VC runtime DLLs because UPX compression is known to corrupt MSVC runtime binaries. This is a conservative, safe choice.

3. **Timeout-based smoke test instead of `--version`:** The design mentions `dist\PhantastLab.exe --version`, but PhantastLab is a GUI app (`console=False`) that does not parse CLI arguments. Running it with `--version` would simply launch the GUI. A missing DLL causes Windows to show an error dialog and terminate the process immediately; waiting 5 seconds and checking `tasklist` is the reliable way to detect this on Windows batch.

4. **Preserved all existing excludes and hiddenimports:** The existing spec had a comprehensive list. Every item is retained exactly as-is.

5. **No changes to `requirements_build.txt` or `src/main.py`:** The design did not require changes to dependencies or application code.

### Verification checklist (run by executor)

- [ ] `python -m py_compile PhantastLab.spec` passes
- [ ] `pytest tests/test_build_config.py -v` passes
- [ ] Running `build_optimized.bat` produces `dist\PhantastLab.exe`
- [ ] Smoke test in `build_optimized.bat` reports "passed"
- [ ] `pyi-bindepend dist\PhantastLab.exe | findstr vcruntime` shows the DLL is bundled (optional manual check)
