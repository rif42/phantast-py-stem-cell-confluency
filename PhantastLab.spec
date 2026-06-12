# -*- mode: python ; coding: utf-8 -*-
"""
Optimized PyInstaller spec for smaller executable.
Explicitly bundles VC runtime DLLs for clean Windows deployment.
"""

import os
import sys
from PyInstaller.building.build_main import Analysis, PYZ, EXE
from PyInstaller.utils.hooks import collect_submodules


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
    ]
    + collect_submodules('skimage.measure', filter=lambda name: '.tests' not in name)
    + collect_submodules('scipy.ndimage', filter=lambda name: '.tests' not in name),
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'matplotlib', 'tkinter', 'PySide6', 'PySide6-Essentials', 'shiboken6',
        'torch', 'tensorflow', 'pandas', 'sklearn',
        'IPython', 'jupyter', 'notebook', 'spyder',
        'pytest', 'sphinx', 'docutils',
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
    strip=False,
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
