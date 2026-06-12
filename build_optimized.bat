@echo off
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
if %ERRORLEVEL% neq 0 (
    echo.
    echo Failed to install build dependencies!
    pause
    exit /b %ERRORLEVEL%
)

:: 4. Verify PyInstaller is available
echo Verifying PyInstaller installation...
python -c "import PyInstaller; print('PyInstaller:', PyInstaller.__version__)"
if %ERRORLEVEL% neq 0 (
    echo.
    echo PyInstaller is not installed correctly!
    pause
    exit /b %ERRORLEVEL%
)

:: 5. Build using the spec file (single source of truth)
echo Building with spec file...
python -m PyInstaller PhantastLab.spec --clean
if %ERRORLEVEL% neq 0 (
    echo.
    echo Build Failed!
    pause
    exit /b %ERRORLEVEL%
)

:: 6. Smoke test: verify the executable starts without crashing
echo.
echo ============================================================
echo Running smoke test...
echo ============================================================
if not exist "dist\PhantastLab.exe" (
    echo ERROR: dist\PhantastLab.exe was not created!
    pause
    exit /b 1
)

start "" "dist\PhantastLab.exe"
:: Wait for the process to either crash or stay running
timeout /t 5 /nobreak >nul

tasklist /fi "imagename eq PhantastLab.exe" /fo csv 2>nul | find /i "PhantastLab.exe" >nul
if %ERRORLEVEL% neq 0 (
    echo.
    echo ERROR: Smoke test failed! PhantastLab.exe crashed or failed to start.
    echo        This usually means a missing DLL or Python module.
    pause
    exit /b 1
)

:: Clean up the running smoke test process
taskkill /f /im PhantastLab.exe >nul 2>&1

echo.
echo ============================================================
echo Build Complete! Smoke test passed.
echo Executable is in: dist\PhantastLab.exe
echo ============================================================
echo.
pause
