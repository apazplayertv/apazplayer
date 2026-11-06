@echo off
cd /d "%~dp0"
python launch.py --mobile
if errorlevel 1 pause
