---
date: 2026-06-11
topic: "Bundle C++ Dependencies for PyInstaller Distribution"
status: validated
---

# Design: Bundling C++ Dependencies for PhantastLab

## Problem Statement

PhantastLab depends on scientific Python packages (NumPy, OpenCV, SciPy, scikit-image, PyQt6) that ship pre-compiled C/C++ extensions. These extensions require the Microsoft Visual C++ runtime (`vcruntime140.dll`, `msvcp140.dll`, etc.) to execute. We need to ensure these runtime dependencies are bundled into the PyInstaller distribution so end users can run the application on clean Windows machines without installing Visual Studio Build Tools or the VC++ Redistributable separately.

## Constraints

- **No runtime compilation** — The app does not invoke `cl.exe`, `g++`, or `nvcc` at runtime
- **Single-file executable** — Build uses `--onefile` mode
- **Zero-install experience** — End user should not need admin privileges or separate installers
- **PyInstaller compatible** — Must work with existing build pipeline (`build_optimized.bat`)
- **No PyQt in models** — Any verification code must live in UI layer, not models

## Approach

**Chosen: Consolidated spec-file build with explicit VC runtime bundling and post-build smoke test.**

PyInstaller already auto-collects most dependency DLLs from site-packages. The gap is ensuring the MSVC runtime itself is explicitly bundled and the build is verified. We will:

1. Update `PhantastLab.spec` to explicitly collect VC runtime DLLs
2. Switch `build_optimized.bat` to use the `.spec` file instead of CLI flags
3. Add a post-build smoke test that runs the executable to catch missing DLLs

**Why not other approaches:**
- Manual DLL copying is fragile across different build environments
- Shipping a VC redist installer breaks the zero-install promise
- MinGW (Scenario B) is unnecessary since we don't compile at runtime

## Architecture

```
Build Pipeline:
  build_optimized.bat
    ├── Creates .venv_build
    ├── Installs requirements_build.txt
    ├── Runs: pyinstaller PhantastLab.spec
    │       └── PhantastLab.spec
    │           ├── Analysis(src/main.py)
    │           ├── binaries=[(vcruntime140.dll, .), (msvcp140.dll, .), ...]
    │           ├── datas=[(phantast_confluency_corrected.py, .)]
    │           ├── hiddenimports=[src.services.*, machineid]
    │           └── excludes=[matplotlib, tkinter, torch, ...]
    │       └── Produces dist/PhantastLab.exe
    └── Smoke test: dist/PhantastLab.exe --version
```

## Components

### 1. PhantastLab.spec (Updated)

Responsibilities:
- Define the single-file executable build configuration
- Explicitly bundle VC runtime DLLs via `binaries` parameter
- Consolidate all exclusions and hidden imports
- Configure UPX to exclude VC runtime DLLs from compression

Key configuration:
- `binaries` — Collect `vcruntime140.dll`, `msvcp140.dll`, `vcruntime140_1.dll`, `msvcp140_1.dll` from system or build environment
- `upx_exclude=['vcruntime140.dll']` — Already present, keep to prevent UPX corruption
- `noarchive=True` — Keep for faster startup (extracts to temp)
- `optimize=2` — Keep for smaller bytecode

### 2. build_optimized.bat (Updated)

Responsibilities:
- Orchestrate the build process in an isolated virtual environment
- Invoke PyInstaller with the `.spec` file instead of CLI flags
- Run post-build smoke test

Changes:
- Replace CLI flags with: `python -m PyInstaller PhantastLab.spec --clean`
- Add pre-build check: verify `pyinstaller` is installed
- Add post-build step: run `dist\PhantastLab.exe --version` (or similar quick check)
- Keep `.venv_build` creation and `requirements_build.txt` installation

### 3. Smoke Test

Responsibilities:
- Verify the built executable can start without missing DLL errors
- Catch bundling issues before distribution

Implementation:
- Run `dist\PhantastLab.exe --version` or `--help` after build
- Expect exit code 0 and no "DLL not found" error dialogs
- If smoke test fails, abort build and print diagnostic message

## Data Flow

1. Developer runs `build_optimized.bat`
2. Script creates `.venv_build` and installs dependencies
3. Script invokes `pyinstaller PhantastLab.spec`
4. PyInstaller `Analysis` scans `src/main.py` and discovers imports
5. PyInstaller auto-collects:
   - NumPy `.pyd` extensions and BLAS DLLs
   - OpenCV `.dll` files
   - PyQt6 Qt6 framework DLLs
   - SciPy/scikit-image compiled extensions
6. Spec explicitly adds VC runtime DLLs to `binaries`
7. PyInstaller packages everything into `dist/PhantastLab.exe`
8. Build script runs smoke test on the executable
9. If smoke test passes, build is successful

## Error Handling

| Failure | Handling |
|---------|----------|
| PyInstaller missing VC runtime DLL | Explicit `binaries` collection ensures it's bundled |
| UPX corrupts VC runtime | `upx_exclude` prevents compression of VC DLLs |
| Smoke test fails (missing DLL) | Build script exits with error, prevents shipping bad build |
| Target machine blocks temp extraction | `noarchive=True` issue — rare, consider `noarchive=False` if reported |
| Build environment missing packages | Pre-build validation fails fast with clear message |

## Testing Strategy

1. **Build verification** — After changes, run `build_optimized.bat` and confirm `dist/PhantastLab.exe` is created
2. **Smoke test** — Run `dist/PhantastLab.exe --version` and verify exit code 0
3. **Clean machine test** (manual/CI) — Copy `dist/PhantastLab.exe` to a fresh Windows VM without VS Build Tools or VC redist installed, verify it launches
4. **Dependency check** — Use `pyi-archive_viewer` or `pyi-bindepend` to inspect bundled DLLs and confirm VC runtime is present

## Open Questions

None — approach is straightforward and well-supported by PyInstaller.
