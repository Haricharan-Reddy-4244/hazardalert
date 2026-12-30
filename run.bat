@echo off
echo Starting HazardAlert v2.0 (MERN) Backend...
start "HazardAlert Backend" cmd /k "cd backend && npm run dev"

echo Starting HazardAlert v2.0 (MERN) Frontend...
start "HazardAlert Frontend" cmd /k "cd frontend && npm run dev"

echo Both servers started!
echo Backend API  : http://localhost:5000/api/health
echo Swagger Docs : http://localhost:5000/api/docs
echo Frontend App : http://localhost:5173
pause
