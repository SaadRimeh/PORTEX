@echo off
setlocal
cd /d "%~dp0"
title PORTEX BACKUP

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\backup-portex.ps1"
set "PORTEX_EXIT=%ERRORLEVEL%"

if not "%PORTEX_EXIT%"=="0" (
  echo.
  echo PORTEX backup failed. Review the message above.
)

pause
exit /b %PORTEX_EXIT%
