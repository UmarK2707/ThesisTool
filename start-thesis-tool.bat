@echo off
title Folio - Personal Thesis Tool
cd /d "%~dp0"

echo Starting Folio (Personal Thesis Tool)...
echo Opening http://127.0.0.1:5173/ in your browser...
echo Press Ctrl+C in this window to stop the server.
echo.

npm run dev -- --host 127.0.0.1 --port 5173 --open

pause
