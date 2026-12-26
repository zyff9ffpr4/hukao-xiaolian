@echo off
chcp 65001 >nul
cd /d "%~dp0"
node excel-to-json.js "%~1" "..\web\data\questions.json"
echo.
pause
