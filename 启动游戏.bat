@echo off
setlocal
rem ============================================================
rem  Xunxing: Jiuzhou Migration Records - local launcher
rem  Zero-build static Web. index.html sits at the repo root so assets/
rem  (seven-period maps, era toponyms, character atlases) load.
rem ============================================================

cd /d "%~dp0"

set "PORT=6060"
set "URL=http://127.0.0.1:%PORT%/"

echo.
echo [Xunxing] Project root: %CD%
echo [Xunxing] Game URL:     %URL%
echo.

rem Detect an already running server on this port
netstat -ano | findstr /C:"127.0.0.1:%PORT% " | findstr "LISTENING" >nul
if not errorlevel 1 (
  echo [Xunxing] Local server is already running on port %PORT%.
  if not "%XUNXING_NO_BROWSER%"=="1" start "" "%URL%"
  echo [Xunxing] Done.
  exit /b 0
)

rem Locate Python 3
where python >nul 2>nul
if %errorlevel%==0 (
  set "PY=python"
) else (
  where py >nul 2>nul
  if %errorlevel%==0 (
    set "PY=py -3"
  ) else (
    echo [ERROR] Python 3 not found. Install Python 3 and add it to PATH, then retry.
    pause
    exit /b 1
  )
)

echo [Xunxing] Starting local HTTP server in a new window...
start "Xunxing Local Server" %PY% -m http.server %PORT% --bind 127.0.0.1

rem Give the server a moment to bind the port
timeout /t 2 /nobreak >nul

if not "%XUNXING_NO_BROWSER%"=="1" start "" "%URL%"

echo [Xunxing] Browser opened. Close the "Xunxing Local Server" window to stop the server.
echo [Xunxing] Other previews:
echo   Seven-period maps : http://127.0.0.1:%PORT%/assets/maps/preview.html
echo   Character atlas   : http://127.0.0.1:%PORT%/assets/periods/characters_preview.html
echo.
endlocal
exit /b 0
