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
