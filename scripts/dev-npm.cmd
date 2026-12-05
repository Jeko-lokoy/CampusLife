@echo off
setlocal
set "CAMPUSLIFE_NODE_DIR=%~dp0..\.tools\node-v24.23.0-win-x64"
if not exist "%CAMPUSLIFE_NODE_DIR%\node.exe" (
  echo Run node scripts/setup-development-runtime.mjs first.
  exit /b 1
)
set "PATH=%CAMPUSLIFE_NODE_DIR%;%PATH%"
pushd "%~dp0.."
"%CAMPUSLIFE_NODE_DIR%\node.exe" "%CAMPUSLIFE_NODE_DIR%\node_modules\npm\bin\npm-cli.js" %*
set "CAMPUSLIFE_NPM_EXIT=%errorlevel%"
popd
exit /b %CAMPUSLIFE_NPM_EXIT%
