@echo off
rem Busca Unreal Engine instalado con Epic Games Launcher y deja su carpeta en UE.
if defined UE if exist "%UE%\Engine\Build\BatchFiles\Build.bat" exit /b 0
set "UE="
for %%V in (5.8 5.9 5.7 5.6 5.5) do if not defined UE for /f "tokens=2,*" %%A in ('reg query "HKLM\SOFTWARE\EpicGames\Unreal Engine\%%V" /v InstalledDirectory 2^>nul ^| find "InstalledDirectory"') do set "UE=%%B"
if defined UE if exist "%UE%\Engine\Build\BatchFiles\Build.bat" exit /b 0
for %%V in (5.8 5.9 5.7 5.6 5.5) do for %%D in (C D E F) do if exist "%%D:\Program Files\Epic Games\UE_%%V\Engine\Build\BatchFiles\Build.bat" ( set "UE=%%D:\Program Files\Epic Games\UE_%%V" & exit /b 0 )
echo.
echo  No encuentro Unreal Engine 5. Instalalo desde Epic Games Launcher (pestana Unreal Engine, Biblioteca)
echo  y vuelve a abrir este archivo. La guia esta en LEEME.md
echo.
exit /b 1
