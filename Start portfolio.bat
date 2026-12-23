@echo off
title Portfolio - localhost
cd /d "%~dp0"
where npm >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org and run this again. & pause & exit /b 1)
echo Installing packages. The first run can take a few minutes...
call npm install
if errorlevel 1 (echo Install failed. See the messages above. & pause & exit /b 1)
echo Starting the site at http://localhost:3000 - keep this window open.
call npm run dev
pause
