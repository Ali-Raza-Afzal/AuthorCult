@echo off
echo ============================================
echo   Building AuthorCult C++11 Backend Server
echo ============================================
where g++ >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] g++ compiler not found in PATH.
    echo Please install MinGW-w64 or MSYS2 and add g++ to your Windows PATH.
    pause
    exit /b 1
)

g++ -std=c++11 -Wall -Wextra ^
    backend/main.cpp ^
    backend/server.cpp ^
    backend/dsa/NovelList.cpp ^
    backend/dsa/ChapterList.cpp ^
    backend/dsa/IdeaCircularList.cpp ^
    backend/dsa/IdeaAssociationList.cpp ^
    backend/structures/Stack.cpp ^
    -lws2_32 -o authorcult_server.exe

if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Compilation failed. Review the compiler errors above.
    pause
    exit /b 1
)

echo [SUCCESS] Built authorcult_server.exe
exit /b 0
