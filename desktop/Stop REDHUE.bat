@echo off
taskkill /fi "WINDOWTITLE eq REDHUE server*" /t /f >nul 2>nul
echo REDHUE er stoppet. Dine data ligger stadig i mappen "data".
timeout /t 3 >nul
