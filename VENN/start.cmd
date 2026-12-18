@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if not exist "server\main.cjs" goto incomplete
if not exist "extension\compare\analysis.js" goto incomplete
set "RUNTIME="
if exist "%ProgramFiles%\nodejs\node.exe" set "RUNTIME=%ProgramFiles%\nodejs\node.exe"
if not defined RUNTIME for %%N in (node.exe) do set "RUNTIME=%%~$PATH:N"
if not defined RUNTIME for /f "usebackq delims=" %%D in (`powershell.exe -NoProfile -Command "(Get-AppxPackage -Name OpenAI.Codex).InstallLocation"`) do if exist "%%D\app\resources\cua_node\bin\node.exe" set "RUNTIME=%%D\app\resources\cua_node\bin\node.exe"
if not defined RUNTIME goto install
"%RUNTIME%" -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 goto install
if /I "%~1"=="--check" goto check
if not exist "server\.env" copy /-Y "server\.env.example" "server\.env" >nul
"%RUNTIME%" -e "try{process.exit(require('./server/config.cjs').settings().apiKey?0:1)}catch{process.exit(1)}"
if not errorlevel 1 goto run
echo GEMINI_API_KEY= 오른쪽에 키를 입력한 후 저장하고 메모장을 닫아 주세요.
notepad.exe "server\.env"
echo 저장했다면 이 창에서 아무 키나 누르세요.
pause >nul
:run
"%RUNTIME%" "server\main.cjs"
if errorlevel 1 pause
exit /b
:check
"%RUNTIME%" "server\main.cjs" --check
exit /b %errorlevel%
:install
echo https://nodejs.org/ 에서 Node.js LTS 22 이상을 설치한 후 start.cmd를 다시 실행하세요.
pause
exit /b 1
:incomplete
echo 전체 패키지를 먼저 압축 해제한 후 start.cmd를 실행하세요.
pause
exit /b 1
