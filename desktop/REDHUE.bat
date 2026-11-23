@echo off
setlocal
title REDHUE Desktop
cd /d "%~dp0"
set "URL=http://127.0.0.1:4747/index.html?app=desktop#home"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js mangler. Hent "LTS" fra https://nodejs.org og installer det.
  echo  Start derefter REDHUE igen.
  echo.
  start "" https://nodejs.org/da/download
  pause
  exit /b 1
)

rem Koerer serveren allerede? Saa aabn bare vinduet.
powershell -NoProfile -Command "try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4747/api/health -TimeoutSec 1|Out-Null;exit 0}catch{exit 1}" >nul 2>nul
if not errorlevel 1 goto open

start "REDHUE server" /min node "%~dp0redhue.mjs"
set /a n=0
:wait
set /a n+=1
powershell -NoProfile -Command "try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4747/api/health -TimeoutSec 1|Out-Null;exit 0}catch{exit 1}" >nul 2>nul
if not errorlevel 1 goto open
if %n% geq 20 (
  echo REDHUE-serveren svarer ikke. Se vinduet "REDHUE server" for fejl.
  pause
  exit /b 1
)
timeout /t 1 /nobreak >nul
goto wait

:open
set "PROFILE=%LOCALAPPDATA%\REDHUE\vindue"
set "EDGE="
for %%P in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe") do if exist %%P set "EDGE=%%~P"
if defined EDGE (
  start "" "%EDGE%" --app="%URL%" --user-data-dir="%PROFILE%" --no-first-run --window-size=520,940
  exit /b 0
)
set "CHROME="
for %%P in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe") do if exist %%P set "CHROME=%%~P"
if defined CHROME (
  start "" "%CHROME%" --app="%URL%" --user-data-dir="%PROFILE%" --no-first-run --window-size=520,940
  exit /b 0
)
start "" "%URL%"
exit /b 0
