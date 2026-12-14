@echo off
cd /d "%~dp0\.."
echo Running C++ Linked List Unit Tests...
g++ -std=c++11 -Wall -Wextra tests/linked_list_tests.cpp ^
    backend/dsa/NovelList.cpp ^
    backend/dsa/ChapterList.cpp ^
    backend/dsa/IdeaCircularList.cpp ^
    backend/dsa/IdeaAssociationList.cpp ^
    backend/structures/Stack.cpp ^
    -o tests/linked_list_tests.exe
if %ERRORLEVEL% NEQ 0 exit /b 1
tests\linked_list_tests.exe

echo.
echo Running Persistence Tests...
g++ -std=c++11 -Wall -Wextra tests/persistence_tests.cpp ^
    backend/server.cpp ^
    backend/dsa/NovelList.cpp ^
    backend/dsa/ChapterList.cpp ^
    backend/dsa/IdeaCircularList.cpp ^
    backend/dsa/IdeaAssociationList.cpp ^
    backend/structures/Stack.cpp ^
    -lws2_32 -o tests/persistence_tests.exe
if %ERRORLEVEL% NEQ 0 exit /b 1
tests\persistence_tests.exe
pause
