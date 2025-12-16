@echo off
echo ============================================
echo   Resume Dashboard - Development Server
echo ============================================
echo.
echo Installing dependencies...
call npm install

echo.
echo Starting Resume Dashboard Dev Server...
echo The app will open in your browser shortly...
echo.

:: Try default port first, then fallback port
start http://localhost:5173

call npm run dev
pause
