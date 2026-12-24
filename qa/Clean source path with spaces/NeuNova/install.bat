@echo off
setlocal
cd /d "%~dp0"
echo.
echo  NeuNova - install
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js tidak ditemukan. Pasang Node 22.22.2 atau LTS lebih baru dari https://nodejs.org
  echo Tutup dan buka ulang terminal sesudah instalasi.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm tidak ditemukan. Perbaiki instalasi Node.js dan PATH.
  pause
  exit /b 1
)
node scripts/commands.mjs install %*
set "NEUNOVA_EXIT=%ERRORLEVEL%"
if not "%NEUNOVA_EXIT%"=="0" echo Proses gagal. Periksa pesan kesalahan di atas. Data cerita tidak direset.
echo.
pause
exit /b %NEUNOVA_EXIT%
