@echo off
title Tiny Chef - Local Server
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0"
echo ============================================
echo   Tiny Chef baslatiliyor: http://localhost:5173
echo   Oyunu kapatmak icin bu pencereyi kapatabilirsin.
echo ============================================
start "" http://localhost:5173
npm.cmd run dev -- --port 5173
pause
