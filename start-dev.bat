@echo off
echo Installing dependencies...
call npm install

echo.
echo Starting Resume Dashboard Dev Server...
echo The app will open in your browser shortly...
echo.

start http://localhost:5174

call npm run dev
pause
