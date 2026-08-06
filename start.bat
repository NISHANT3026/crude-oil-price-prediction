@echo off
REM ═══════════════════════════════════════════════════════════
REM  PETROL AI — Oil Price Prediction Platform (Windows)
REM ═══════════════════════════════════════════════════════════

echo.
echo ╔══════════════════════════════════════════════╗
echo ║        PETROL AI — OIL INTELLIGENCE          ║
echo ╚══════════════════════════════════════════════╝
echo.

SET ROOT=%~dp0
SET BACKEND=%ROOT%backend
SET FRONTEND=%ROOT%frontend
SET MODELS=%BACKEND%\models

REM Step 1: Python deps
echo [1/4] Installing Python dependencies...
pip install fastapi uvicorn scikit-learn pandas numpy vaderSentiment joblib python-multipart --break-system-packages -q 2>NUL
if errorlevel 1 pip install fastapi uvicorn scikit-learn pandas numpy vaderSentiment joblib python-multipart --user -q

REM Step 2: Train model
if not exist "%MODELS%\price_model.pkl" (
  echo [2/4] Training ML model (first run - takes ~60 seconds^)...
  cd /d "%BACKEND%"
  python ml\train_model.py
  echo    Model trained!
) else (
  echo [2/4] ML model already trained.
)

REM Step 3: Frontend deps
echo [3/4] Checking frontend dependencies...
if not exist "%FRONTEND%\node_modules" (
  echo    Installing npm packages...
  cd /d "%FRONTEND%"
  npm install
)

REM Step 4: Start servers
echo [4/4] Starting servers...
echo.
echo    Backend  - http://localhost:8000
echo    Frontend - http://localhost:3000
echo.

REM Start backend
start "Petrol AI Backend" cmd /c "cd /d %BACKEND% && python -m uvicorn server:app --host 0.0.0.0 --port 8000 --reload"

REM Wait a few seconds
timeout /t 5 /nobreak > NUL

REM Start frontend (opens browser)
start "Petrol AI Frontend" cmd /c "cd /d %FRONTEND% && npm run dev"

echo.
echo ╔══════════════════════════════════════════════╗
echo ║  PETROL AI IS RUNNING!                       ║
echo ║  Browser will open automatically             ║
echo ╚══════════════════════════════════════════════╝
echo.
timeout /t 3 /nobreak > NUL
start http://localhost:3000
