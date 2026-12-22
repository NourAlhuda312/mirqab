@echo off
setlocal
cd /d "%~dp0"
if not exist ".mirqab\keys\reviewer.txt" (
    echo Start Mirqab first.
    pause
    exit /b 1
)
clip.exe < ".mirqab\keys\reviewer.txt"
if errorlevel 1 exit /b 1
echo Local review key copied. Select Municipality, then paste. Never share this key.
timeout /t 5 >nul
