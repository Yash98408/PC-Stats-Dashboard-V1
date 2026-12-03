@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Start FPS Capture.ps1"
if errorlevel 1 pause
