@echo off
REM Website Builder OS - Windows Installer Launcher
REM Double-click or run from Command Prompt: install.bat
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
if %ERRORLEVEL% NEQ 0 pause
