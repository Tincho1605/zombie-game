@echo off
setlocal
cd /d "%~dp0"
title Horda Cero - Unreal Engine
call "%~dp0busca_unreal.bat"
if errorlevel 1 ( pause & exit /b 1 )
echo  Unreal: %UE%
echo.
echo  1 de 2: compilando el juego. La primera vez tarda unos minutos...
call "%UE%\Engine\Build\BatchFiles\Build.bat" HordaUEEditor Win64 Development -Project="%~dp0HordaUE.uproject" -WaitMutex > "%~dp0compila.log" 2>&1
if errorlevel 1 (
  echo.
  echo  No se ha podido compilar. Lo normal es que falte Visual Studio con "Desarrollo de juegos con C++".
  echo  Los errores estan en compila.log ; pasame ese archivo y lo arreglo.
  findstr /i /c:"error" "%~dp0compila.log"
  pause
  exit /b 1
)
echo  2 de 2: abriendo el editor. La primera vez importa los modelos el solo; al final sale un aviso.
start "" "%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%~dp0HordaUE.uproject"
