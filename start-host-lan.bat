@echo off
title ArtCanvas Host Server (Admin + LAN)
cd /d "%~dp0"
echo ============================================
echo   Dang khoi dong ArtCanvas (Web + JSON DB)
echo ============================================
start "ArtCanvas JSON Server (3000)" cmd /k npx json-server --host 0.0.0.0 --port 3000 db.json
node scripts\start-web-lan.mjs
pause
