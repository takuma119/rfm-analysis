@echo off
rem RFM Analysis Tool - double-click to start backend + frontend
rem First run: creates .venv, installs requirements, runs npm install automatically.
setlocal
cd /d %~dp0

rem --- Backend setup (first run only) ---
if not exist ".venv\Scripts\python.exe" (
    echo [Setup] Creating Python virtual environment .venv ...
    where py >nul 2>nul
    if not errorlevel 1 (
        py -3 -m venv .venv
    ) else (
        python -m venv .venv
    )
    if errorlevel 1 goto :error
    echo [Setup] Installing Python packages from requirements.txt ...
    echo         This can take several minutes on the first run.
    ".venv\Scripts\python.exe" -m pip install --upgrade pip
    if errorlevel 1 goto :error
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 goto :error
)

rem --- Frontend setup (first run only) ---
if not exist "frontend\node_modules" (
    echo [Setup] Installing frontend packages with npm install ...
    echo         This can take a few minutes on the first run.
    pushd frontend
    call npm install
    if errorlevel 1 (
        popd
        goto :error
    )
    popd
)

echo Starting backend (http://localhost:8000) ...
start "RFM Backend" cmd /k ".venv\Scripts\python.exe -m uvicorn backend.server:app --port 8000"

echo Starting frontend (http://localhost:5173) ...
start "RFM Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo Waiting for servers to come up ...
timeout /t 6 /nobreak >nul
start http://localhost:5173

echo.
echo Backend:  http://localhost:8000
echo Frontend: http://localhost:5173
echo To stop: close the two command windows (RFM Backend / RFM Frontend),
echo          or press Ctrl+C in each window.
pause
exit /b 0

:error
echo.
echo [Error] Setup failed. Check the messages above.
echo         Make sure Python 3.12 and Node.js are installed and on PATH.
pause
exit /b 1
