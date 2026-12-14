@echo off
cd /d "%~dp0"
echo ============================================
echo   Starting AuthorCult Studio
echo ============================================

if not exist "authorcult_server.exe" (
    echo Compiling AuthorCult backend for first run...
    call build.bat
    if %ERRORLEVEL% NEQ 0 exit /b 1
)

echo Launching AuthorCult server on http://127.0.0.1:8080 ...
start "AuthorCult Server" cmd /c "authorcult_server.exe . 8080"

timeout /t 2 /nobreak >nul

echo Opening AuthorCult in your browser...
start "" "http://127.0.0.1:8080"

echo.
echo AuthorCult is running at http://127.0.0.1:8080
echo To stop the server safely and save all data, double-click stop.bat.
exit /b 0
