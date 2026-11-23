@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath('Desktop');$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $d 'REDHUE.lnk'));$s.TargetPath=(Join-Path (Get-Location) 'REDHUE.bat');$s.WorkingDirectory=(Get-Location).Path;$s.IconLocation=(Join-Path (Get-Location) 'redhue.ico');$s.WindowStyle=7;$s.Description='REDHUE Desktop';$s.Save()"
echo Genvejen "REDHUE" ligger nu paa dit skrivebord.
timeout /t 3 >nul
