@echo off
setlocal
cd /d "%~dp0"
title PORTEX STOP

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-portex.ps1"
set "PORTEX_EXIT=%ERRORLEVEL%"

if not "%PORTEX_EXIT%"=="0" (
  echo.
  echo PORTEX could not be stopped. Review the message above.
  pause
)

exit /b %PORTEX_EXIT%
