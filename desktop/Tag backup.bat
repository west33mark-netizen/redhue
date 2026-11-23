@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "Compress-Archive -Path 'data','.env' -DestinationPath ('REDHUE-backup-' + (Get-Date -Format 'yyyy-MM-dd_HHmm') + '.zip') -Force" 2>nul
echo Backup gemt som REDHUE-backup-....zip i denne mappe.
echo (Appens egne data i vinduet: Indstillinger - Sikkerhedskopi.)
timeout /t 4 >nul
