@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js topilmadi. Node.js o'rnating.
 pause
 exit /b 1
)
if not exist voice.js (
 echo Ovoz uchun kutubxonalar birinchi marta yuklanmoqda.
 call npm.cmd ci
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo DeutschCoach: http://127.0.0.1:3220
echo AI uchun Ollama ochiq bolishi kerak.
start "" http://127.0.0.1:3220
node server.js
pause
