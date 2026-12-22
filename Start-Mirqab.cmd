@echo off
setlocal
cd /d "%~dp0"
echo Mirqab - Local course demo
echo First run needs Internet, about 3 GB free space and a few minutes.
if not exist .mirqab\downloads mkdir .mirqab\downloads
if not exist .mirqab\python mkdir .mirqab\python
if not exist .mirqab\tmp mkdir .mirqab\tmp
set "TEMP=%CD%\.mirqab\tmp"
set "TMP=%TEMP%"
if exist .mirqab\python\ready goto launch
set "zipfile=.mirqab\downloads\python.zip"
if exist "%zipfile%" goto verify
echo Getting the local Python runtime ...
curl.exe --proto "=https" --proto-redir "=https" -fSL --retry 3 https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip -o "%zipfile%.part" || goto failed
move /y "%zipfile%.part" "%zipfile%" >nul || goto failed
:verify
powershell.exe -NoProfile -Command "$h=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($env:zipfile))).Replace('-',''); if($h -ne '4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3'){throw 'Invalid Python download'}" || goto failed
tar.exe -xf "%zipfile%" -C .mirqab\python || goto failed
(
echo python312.zip
echo .
echo ..\packages
echo ..\downloads\pip.whl
echo ..\..
echo import site
) > .mirqab\python\python312._pth
echo ok > .mirqab\python\ready
:launch
.mirqab\python\python.exe -B -X utf8 -m demo.windows
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check the message above and the instructions in README.md.
if not defined MIRQAB_HEADLESS pause
exit /b 1
