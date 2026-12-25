@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Pasang Node.js 24 LTS dahulu dari https://nodejs.org/
  pause
  exit /b 1
)
echo Buka http://127.0.0.1:4173/ di browser. Tutup jendela ini untuk menghentikan server.
node scripts\serve.mjs
pause
