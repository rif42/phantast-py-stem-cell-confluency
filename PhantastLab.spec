# -*- mode: python ; coding: utf-8 -*-
"""
Optimized PyInstaller spec for smaller executable.
"""

from PyInstaller.building.build_main import Analysis, PYZ, EXE

a = Analysis(
    ['src\\main.py'],
    pathex=[],
    binaries=[],
    datas=[('phantast_confluency_corrected.py', '.')],
    hiddenimports=[
        'src.services.hw_fingerprint',
        'src.services.killswitch', 
        'src.services.killswitch_persistence',
        'src.services.killswitch_hmac',
        'src.services.killswitch_obfuscation',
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
    upx_exclude=['vcruntime140.dll'],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
