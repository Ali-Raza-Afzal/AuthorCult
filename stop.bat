@echo off
echo Stopping AuthorCult server safely (saving data first)...
powershell -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/shutdown' -Method POST -UseBasicParsing | Out-Null; Write-Host 'AuthorCult data saved and server stopped.' } catch { Write-Host 'Server was not running or already stopped.' }"
taskkill /IM authorcult_server.exe /F >nul 2>nul
pause
