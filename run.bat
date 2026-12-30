@echo off
echo ======================================================
echo  HazardAlert v2.0 (MERN) — Local Launcher
echo ======================================================
echo.
echo [1/3] Starting persistent local MongoDB (skip if using Atlas)...
start "HazardAlert MongoDB" cmd /k "cd backend && npm run dev:db"

timeout /t 4 /nobreak >nul

echo [2/3] Starting Express + Socket.IO API server...
start "HazardAlert Backend" cmd /k "cd backend && npm run dev"

timeout /t 2 /nobreak >nul

echo [3/3] Starting React + Vite frontend...
start "HazardAlert Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo All services starting:
echo   Frontend App : http://localhost:5173
echo   Backend API  : http://localhost:5000/api/health
echo   Swagger Docs : http://localhost:5000/api/docs
echo.
echo Tip: First time only, run "cd backend && npm run seed" to load demo hazards.
pause
