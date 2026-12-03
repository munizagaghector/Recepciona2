@echo off
chcp 65001 >nul
title MTC Garage - Recepcion de vehiculos
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta instalar Node.js.
  echo  Descargalo desde https://nodejs.org  (boton "LTS"), instalalo y vuelve a abrir este archivo.
  echo.
  pause
  exit /b
)

if not exist node_modules (
  echo Instalando por primera vez, espera un momento...
  call npm install --omit=dev
)

node --no-warnings server.js
echo.
echo La app se detuvo. Cierra esta ventana o presiona una tecla para salir.
pause >nul
