@echo off
echo === Smart Anganwadi Nutrition System - Local Setup ===
echo.

where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Node.js 20+ is required. Download from https://nodejs.org/
  exit /b 1
)

echo [1/3] Installing frontend and local Node server dependencies...
call npm install
if %ERRORLEVEL% NEQ 0 exit /b 1

where python >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  echo [2/3] Setting up optional Python FastAPI environment...
  if not exist backend\.venv (
    python -m venv backend\.venv
  )
  call backend\.venv\Scripts\activate.bat
  pip install -r backend\requirements.txt
) else (
  echo [2/3] Python not detected; local Express + SQLite server will be used.
)

echo [3/3] Setup complete! Run start.bat to launch the application.
pause
