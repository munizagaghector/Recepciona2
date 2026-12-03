@echo off
chcp 65001 >nul
cd /d "%~dp0"
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HHmm"') do set FECHA=%%i
if not exist respaldos mkdir respaldos
echo Copiando datos a respaldos\respaldo_%FECHA% ...
xcopy data "respaldos\respaldo_%FECHA%\" /E /I /Q /Y
echo.
echo Respaldo listo en la carpeta: respaldos\respaldo_%FECHA%
echo Recomendado: copia esa carpeta tambien a un pendrive o a Google Drive.
pause
