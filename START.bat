@echo off
setlocal
cd /d "%~dp0"
title PORTEX START

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-portex.ps1"
set "PORTEX_EXIT=%ERRORLEVEL%"

if not "%PORTEX_EXIT%"=="0" (
  echo.
  echo PORTEX could not be started. Review the message above.
  pause
)

exit /b %PORTEX_EXIT%
