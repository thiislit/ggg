@echo off
title RPS Retro - Game Server
color 0A

echo ===================================================
echo               STARTING RPS RETRO
echo ===================================================
echo.
echo Starting the game's local server...
echo Opening the game in your default browser...
echo.

cd /d "%~dp0.."

start http://localhost:8080

npx http-server www -p 8080 -c-1
