@echo off
echo ============================================
echo   Resume Dashboard - Production Build
echo ============================================
echo.

if not exist "dist\index.html" (
    echo ERROR: dist folder not found!
    echo Please run 'npm run build' first, or use start-dev.bat
    echo.
    pause
    exit /b 1
)

echo Starting local server for the built app...
echo.
echo The app will open at http://localhost:3000
echo Press Ctrl+C to stop the server.
echo.

start http://localhost:3000
npx serve dist -l 3000
pause
