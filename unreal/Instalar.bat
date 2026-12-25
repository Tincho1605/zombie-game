@echo off
rem Horda Cero: instala lo necesario para la copia de Unreal Engine, la compila y la abre. Doble clic y listo.
rem Se puede cerrar y volver a abrir cuando se quiera: sigue por donde iba.
setlocal
title Horda Cero - instalar Unreal Engine
set "HORDA_YO=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:HORDA_YO,[Text.Encoding]::UTF8); & ([scriptblock]::Create($t.Substring($t.IndexOf('#'+'--PS--'))))"
set "SALIDA=%errorlevel%"
if not defined HORDA_PRUEBA pause
exit /b %SALIDA%
#--PS--
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$prueba = [bool]$env:HORDA_PRUEBA   # comprobación automática en GitHub: contesta que sí y no abre ventanas
$rama = 'claude/serene-dijkstra-6zyndx'; $zip = "https://github.com/tincho1605/zombie-game/archive/refs/heads/$rama.zip"
$x86 = ${env:ProgramFiles(x86)}; $tmp = Join-Path $env:TEMP 'HordaCero'; New-Item -ItemType Directory -Force $tmp | Out-Null

function Paso($n, $t) { Write-Host ''; Write-Host " $n de 5  $t" -ForegroundColor Cyan }
function Bien($t) { Write-Host "   OK   $t" -ForegroundColor Green }
function Nota($t) { Write-Host "        $t" }
function Ojo($t) { Write-Host "   !    $t" -ForegroundColor Yellow }
function Fin($t) { Write-Host ''; Write-Host "   X    $t" -ForegroundColor Red; Write-Host ''; exit 1 }
function Pregunta($t) { if ($prueba) { return $true }; Write-Host ''; return (Read-Host "   $t (S/N)") -match '^\s*[sSyY]' }

# baja un instalador oficial y comprueba su firma antes de abrirlo
function Baja($url, $nombre, $firma) {
  $f = Join-Path $tmp $nombre; Nota "Descargando $nombre..."; Invoke-WebRequest -UseBasicParsing $url -OutFile $f
  $s = Get-AuthenticodeSignature $f
  if ($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notmatch $firma) { Remove-Item $f -Force; Fin "La firma de $nombre no es la de su fabricante. No lo abro. Vuelve a intentarlo más tarde." }
  return $f
}
# abre un instalador con permiso de administrador (sale el aviso de Windows) y espera a que acabe
function Instala($exe, $arg) {
  try { $p = Start-Process -FilePath $exe -ArgumentList $arg -Verb RunAs -Wait -PassThru } catch { Fin 'Windows no ha dado permiso para instalar. Vuelve a abrir este archivo y pulsa Sí en el aviso.' }
  return $p.ExitCode
}

# ---- qué hay instalado ----
function VisualStudio($filtro) {
  $w = Join-Path $x86 'Microsoft Visual Studio\Installer\vswhere.exe'; if (-not (Test-Path $w)) { return $null }
  return (& $w -products '*' -latest -format json @filtro | Out-String | ConvertFrom-Json | Select-Object -First 1)
}
function SdkWindows { Get-ChildItem (Join-Path $x86 'Windows Kits\10\Include') -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^10\.0\.(\d+)' -and [int]$Matches[1] -ge 22621 -and (Test-Path (Join-Path $_.FullName 'um\Windows.h')) } | Select-Object -Last 1 }
function VSListo { $v = VisualStudio @('-version', '[17.14,18.0)', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64'); if ($v -and (SdkWindows)) { return $v } }
function Epic {
  foreach ($d in $x86, $env:ProgramFiles) { foreach ($b in 'Win64', 'Win32') { $e = Join-Path $d "Epic Games\Launcher\Portal\Binaries\$b\EpicGamesLauncher.exe"; if (Test-Path $e) { return $e } } }
  $k = Get-ItemProperty 'Registry::HKEY_CLASSES_ROOT\com.epicgames.launcher\shell\open\command' -ErrorAction SilentlyContinue
  if ($k -and $k.'(default)' -match '"?([^"]+?\.exe)' -and (Test-Path $Matches[1])) { return $Matches[1] }
}
function Unreal {
  $sitios = @{}; $dat = Join-Path $env:ProgramData 'Epic\UnrealEngineLauncher\LauncherInstalled.dat'
  if (Test-Path $dat) { try { (Get-Content -Raw $dat | ConvertFrom-Json).InstallationList | Where-Object { $_.AppName -match '^UE_(5\.\d+)$' } | ForEach-Object { $sitios[($_.AppName -replace 'UE_', '')] = $_.InstallLocation } } catch { } }
  Get-ChildItem 'HKLM:\SOFTWARE\EpicGames\Unreal Engine' -ErrorAction SilentlyContinue | ForEach-Object { $d = (Get-ItemProperty $_.PSPath).InstalledDirectory; if ($d -and -not $sitios[$_.PSChildName]) { $sitios[$_.PSChildName] = $d } }
  foreach ($v in '5.8', '5.9', '5.7', '5.6', '5.5') { $d = $sitios[$v]; if ($d -and (Test-Path (Join-Path $d 'Engine\Build\BatchFiles\Build.bat')) -and (Test-Path (Join-Path $d 'Engine\Binaries\Win64\UnrealEditor.exe'))) { return [pscustomobject]@{ Version = $v; Carpeta = $d } } }
}

try {
  Write-Host ''; Write-Host ' HORDA CERO - copia para Unreal Engine 5' -ForegroundColor White

  # ---- 1: el PC ----
  Paso 1 'Mirando tu PC'
  $so = Get-CimInstance Win32_OperatingSystem; $ram = [math]::Round($so.TotalVisibleMemorySize / 1MB); $gpu = (Get-CimInstance Win32_VideoController | ForEach-Object Name) -join ', '
  $discos = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Sort-Object FreeSpace -Descending)
  Nota "$($so.Caption) ($($so.BuildNumber)), $ram GB de memoria"; Nota "Gráfica: $gpu"
  $discos | ForEach-Object { Nota ("Disco {0} {1:N0} GB libres de {2:N0}" -f $_.DeviceID, ($_.FreeSpace / 1GB), ($_.Size / 1GB)) }
  if (-not [Environment]::Is64BitOperatingSystem) { Fin 'Unreal Engine 5 necesita Windows de 64 bits.' }
  if ([int]$so.BuildNumber -lt 19044) { Fin 'Unreal Engine 5.8 necesita Windows 10 versión 22H2 o Windows 11. Actualiza Windows y vuelve a abrir este archivo.' }
  if ($ram -lt 15) { Ojo 'Epic recomienda 32 GB de memoria. Con menos de 16 GB puede ir muy lento o no compilar.' } elseif ($ram -lt 31) { Ojo 'Epic recomienda 32 GB de memoria. Con 16 GB funciona, pero más despacio.' }
  $vs = VSListo; $epic = Epic; $ue = Unreal; $falta = @()
  if ($vs) { Bien "$($vs.displayName) $($vs.catalog.productDisplayVersion)" } else { $falta += 'Visual Studio 2022 Community con las herramientas de C++ para juegos (gratis para uso personal)' }
  if ($ue) { Bien "Unreal Engine $($ue.Version) en $($ue.Carpeta)" } else { if (-not $epic) { $falta += 'Epic Games Launcher (gratis)' } else { Bien 'Epic Games Launcher' }; $falta += 'Unreal Engine 5.8, desde Epic Games Launcher y con tu cuenta de Epic' }
  if ($falta) {
    Write-Host ''; Nota 'Falta por instalar:'; $falta | ForEach-Object { Nota " - $_" }
    if (-not $ue -and $discos[0].FreeSpace -lt 100GB) { Ojo 'Conviene tener unos 100 GB libres en un mismo disco. Con menos, puede que no quepa.' }
    if (-not (Pregunta '¿Lo instalo?')) { Nota 'De acuerdo, no he cambiado nada.'; exit 0 }
  }

  # ---- 2: Visual Studio ----
  Paso 2 'Visual Studio 2022'
  if (-not $vs) {
    $piezas = '--add Microsoft.VisualStudio.Workload.NativeGame --add Microsoft.VisualStudio.Workload.NativeDesktop --add Microsoft.VisualStudio.Component.VC.Tools.x86.x64 --add Microsoft.VisualStudio.Component.Windows11SDK.22621 --includeRecommended --passive --norestart'
    $ya = VisualStudio @('-version', '[17.0,18.0)'); $setup = Join-Path $x86 'Microsoft Visual Studio\Installer\setup.exe'
    Nota 'Pulsa Sí en el aviso de Windows. Verás su ventana avanzar sola; tarda según tu conexión.'
    if ($ya -and (Test-Path $setup)) {
      if ([version]$ya.installationVersion -lt [version]'17.14') { Nota 'Actualizando el Visual Studio 2022 que ya tienes...'; $c = Instala $setup "update --installPath `"$($ya.installationPath)`" --passive --norestart" }
      Nota 'Añadiendo las herramientas de C++ para juegos...'; $c = Instala $setup "modify --installPath `"$($ya.installationPath)`" $piezas"
    } else { $c = Instala (Baja 'https://aka.ms/vs/17/release/vs_community.exe' 'vs_community.exe' 'O=Microsoft Corporation') "$piezas --wait" }
    $vs = VSListo
    if (-not $vs) {
      switch ($c) { 1602 { Fin 'Has cancelado la instalación de Visual Studio. Vuelve a abrir este archivo para seguir.' } 1618 { Fin 'Windows está instalando otra cosa. Espera a que acabe y vuelve a abrir este archivo.' } 8006 { Fin 'Cierra Visual Studio y vuelve a abrir este archivo.' } }
      Fin "Visual Studio no ha quedado instalado (código $c). Reinicia el PC y vuelve a abrir este archivo."
    }
    if ($c -in 3010, 1641) { Ojo 'Visual Studio pide reiniciar el PC. Si algo falla más adelante, reinicia y vuelve a abrir este archivo.' }
  }
  Bien "$($vs.displayName), SDK de Windows $((SdkWindows).Name)"

  # ---- 3: el proyecto ----
  Paso 3 'El juego'
  $aqui = Split-Path $env:HORDA_YO
  if (Test-Path (Join-Path $aqui 'HordaUE.uproject')) { $juego = $aqui }
  else {
    $c = $discos | Where-Object { $_.DeviceID -eq $env:SystemDrive }; $disco = if ($c -and $c.FreeSpace -gt 15GB) { $env:SystemDrive } else { $discos[0].DeviceID }
    $juego = "$disco\Horda\unreal"; $f = Join-Path $tmp 'horda.zip'; Nota "Descargando la última versión en $juego ..."; Invoke-WebRequest -UseBasicParsing $zip -OutFile $f
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $copia = Join-Path $juego ('Saved\Antes\' + (Get-Date -Format 'yyyyMMdd-HHmmss')); $nuevos = 0; $z = [IO.Compression.ZipFile]::OpenRead($f)
    try {
      foreach ($e in $z.Entries) {
        if (-not $e.Name -or $e.FullName -notmatch '^[^/]+/unreal/(.+)$') { continue }
        $r = $Matches[1] -replace '/', '\'; if ($r -match '(^|\\)\.\.(\\|$)|:') { continue }
        $d = Join-Path $juego $r; $m = New-Object IO.MemoryStream; $s = $e.Open(); try { $s.CopyTo($m) } finally { $s.Dispose() }; $b = $m.ToArray()
        if (Test-Path -LiteralPath $d) {
          $v = [IO.File]::ReadAllBytes($d); if ($v.Length -eq $b.Length -and [Convert]::ToBase64String($v) -ceq [Convert]::ToBase64String($b)) { continue }
          $g = Join-Path $copia $r; New-Item -ItemType Directory -Force (Split-Path $g) | Out-Null; Copy-Item -LiteralPath $d $g   # lo que hubiera cambiado se guarda, no se pierde
        }
        New-Item -ItemType Directory -Force (Split-Path $d) | Out-Null; [IO.File]::WriteAllBytes($d, $b); $nuevos++
      }
    } finally { $z.Dispose() }
    if (-not (Test-Path (Join-Path $juego 'HordaUE.uproject'))) { Fin 'La descarga del juego ha llegado incompleta. Vuelve a abrir este archivo.' }
    Nota "$nuevos archivos nuevos o actualizados"; if (Test-Path $copia) { Nota "Los que había antes están en $copia" }
  }
  Bien $juego

  # ---- 4: Unreal ----
  Paso 4 'Unreal Engine 5.8'
  if (-not $ue) {
    if (-not $epic) { Nota 'Instalando Epic Games Launcher. Pulsa Sí en el aviso de Windows...'; $m = Baja 'https://launcher-public-service-prod06.ol.epicgames.com/launcher/api/installer/download/EpicGamesLauncherInstaller.msi' 'EpicGamesLauncherInstaller.msi' 'Epic Games'; $c = Instala 'msiexec.exe' "/i `"$m`" /passive /norestart"; $epic = Epic; if (-not $epic) { Fin "Epic Games Launcher no ha quedado instalado (código $c). Vuelve a abrir este archivo." } }
    Bien 'Epic Games Launcher'
    if (-not $prueba) { Start-Process $epic }
    Write-Host ''; Write-Host '   AHORA TE TOCA A TI, en la ventana de Epic Games:' -ForegroundColor Yellow
    Nota '1. Inicia sesión, o crea una cuenta gratis.'
    Nota '2. A la izquierda pulsa «Unreal Engine»; arriba, «Biblioteca».'
    Nota '3. Pulsa el «+» junto a «Versiones del motor», elige la 5.8 y pulsa «Instalar».'
    Nota '4. Acepta la licencia. En «Opciones» puedes quitar Android, iOS y los símbolos de depuración: ocupará menos.'
    Write-Host ''; Nota 'Deja esta ventana abierta y el PC encendido: cuando termine, sigo solo.'
    Nota 'Si la cierras no pasa nada: vuelve a abrir este archivo cuando Unreal esté instalado.'
    $t0 = Get-Date; $pausa = if ($prueba) { 3 } else { 20 }
    while (-not $ue) { if ($prueba -and ((Get-Date) - $t0).TotalMinutes -gt 5) { Fin 'La prueba no ha encontrado Unreal.' }; Start-Sleep $pausa; $ue = Unreal; Write-Host ("`r        Esperando a Unreal... {0:N0} min " -f ((Get-Date) - $t0).TotalMinutes) -NoNewline }
    Write-Host ''
  }
  Bien "Unreal Engine $($ue.Version) en $($ue.Carpeta)"; if ($ue.Version -ne '5.8') { Ojo 'El juego está preparado para la 5.8. Con otra versión puede pedir convertir el proyecto o dar errores.' }

  # ---- 5: compilar y abrir ----
  Paso 5 'Compilando el juego (la primera vez tarda bastante)'
  $log = Join-Path $juego 'compila.log'; $bat = Join-Path $ue.Carpeta 'Engine\Build\BatchFiles\Build.bat'; $proy = Join-Path $juego 'HordaUE.uproject'
  $p = Start-Process cmd.exe -ArgumentList "/d /s /c `"`"$bat`" HordaUEEditor Win64 Development -Project=`"$proy`" -WaitMutex > `"$log`" 2>&1`"" -NoNewWindow -PassThru; $null = $p.Handle; $t0 = Get-Date
  while (-not $p.WaitForExit(2000)) { Write-Host ("`r        {0:N0} min " -f ((Get-Date) - $t0).TotalMinutes) -NoNewline }
  Write-Host ''
  if ($p.ExitCode -ne 0) {
    $mal = @(Select-String -LiteralPath $log -Pattern '\berror\b|fatal|unresolved external|not found|no se encuentra' | ForEach-Object { $_.Line.Trim() } | Select-Object -Unique -First 60); if (-not $mal) { $mal = @(Get-Content -LiteralPath $log -Tail 40) }
    $texto = "No compila en Unreal $($ue.Version) (código $($p.ExitCode)). Errores:`r`n" + ($mal -join "`r`n"); $mal | Select-Object -First 12 | ForEach-Object { Nota $_ }
    try { Set-Clipboard $texto; $pega = 'Los errores ya están copiados: ve al chat, pulsa Ctrl+V y envíamelos.' } catch { $pega = "Manda al chat el archivo $log" }
    if (-not $prueba) { Start-Process explorer.exe "/select,`"$log`"" }
    Fin "No ha compilado. $pega Cuando lo arregle, vuelve a abrir este archivo: baja la versión corregida él solo."
  }
  Bien 'Compilado'
  if (-not $prueba) { Start-Process (Join-Path $ue.Carpeta 'Engine\Binaries\Win64\UnrealEditor.exe') "`"$proy`"" }
  Write-Host ''; Write-Host '   LISTO. Se está abriendo el editor.' -ForegroundColor Green
  Nota 'La primera vez importa los modelos él solo y avisa al acabar. Después pulsa el botón verde Reproducir (Alt+P).'
  Nota "Para abrirlo otro día: $juego\Abrir.bat"; Write-Host ''; exit 0
} catch { Fin "Algo ha fallado: $($_.Exception.Message) (línea $($_.InvocationInfo.ScriptLineNumber)). Copia este mensaje en el chat. Puedes volver a abrir este archivo: sigue por donde iba." }
