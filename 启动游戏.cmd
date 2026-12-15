@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required for local preview. Install Node.js 22 or newer.
  echo Online demo players do not need Node.js.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:4173/ in your browser.
node "game\server.mjs"
pause
