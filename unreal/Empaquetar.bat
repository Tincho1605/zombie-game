@echo off
setlocal
cd /d "%~dp0"
title Horda Cero - crear el .exe
call "%~dp0busca_unreal.bat"
if errorlevel 1 ( pause & exit /b 1 )
if not exist "%~dp0Content\Horda\importado.txt" ( echo  Abre antes el proyecto una vez con Abrir.bat para que importe los modelos. & pause & exit /b 1 )
echo  Creando el juego en la carpeta Paquete. Puede tardar bastante...
call "%UE%\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun -project="%~dp0HordaUE.uproject" -noP4 -platform=Win64 -clientconfig=Shipping -build -cook -stage -pak -archive -archivedirectory="%~dp0Paquete" -prereqs -utf8output > "%~dp0paquete.log" 2>&1
if errorlevel 1 ( echo  Algo ha fallado; el detalle esta en paquete.log & pause & exit /b 1 )
echo  Listo: Paquete\Windows\HordaUE.exe
start "" "%~dp0Paquete"
pause
