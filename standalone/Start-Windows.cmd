@echo off
cd /d "%~dp0"
set OPEN_STUDIO=1
runtime\node.exe server.cjs %*
if errorlevel 1 pause
