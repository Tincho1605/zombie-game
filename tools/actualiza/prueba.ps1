# Instala una versión publicada, la abre como lo haría una persona, espera a que baje la siguiente, la cierra y mira si se ha instalado sola.
param([string]$Desde = 'v3.8.0', [int]$Espera = 420, [switch]$SinGrafica)
$ErrorActionPreference = 'Continue'
$exe = "$env:RUNNER_TEMP\vieja.exe"; $casa = "$env:LOCALAPPDATA\Programs\Horda Cero"; $app = "$casa\Horda Cero.exe"; $cache = "$env:LOCALAPPDATA\horda-cero-updater"
function Version { if (Test-Path $app) { (Get-Item $app).VersionInfo.ProductVersion } else { 'no instalada' } }
function Mira($t) { Write-Host "--- $t"; Write-Host "versión instalada: $(Version)"; Get-ChildItem $cache -Recurse -ErrorAction SilentlyContinue | ForEach-Object { Write-Host ("{0,12} {1}" -f $_.Length, $_.FullName) } }
Invoke-WebRequest "https://github.com/tincho1605/zombie-game/releases/download/$Desde/HordaCero-Windows.exe" -OutFile $exe
$p = Start-Process $exe -ArgumentList '/S' -PassThru -Wait; Write-Host "instalador: $($p.ExitCode)"
if (-not (Test-Path $app)) { Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter '*.exe' | ForEach-Object { Write-Host $_.FullName } }
Mira 'recién instalada'
$t0 = Get-Date
# sin tarjeta gráfica el juego dibuja con el procesador y la página no atiende a nada; con -SinGrafica ni lo intenta, como si fuera un equipo desahogado
$graf = if ($SinGrafica) { '--disable-gpu','--disable-software-rasterizer' } else { '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader' }
$j = Start-Process $app -ArgumentList (@('--ventana','--enable-logging=file',"--log-file=$env:RUNNER_TEMP\juego.log") + $graf) -PassThru
$listo = $false
while (((Get-Date) - $t0).TotalSeconds -lt $Espera) { Start-Sleep 5; if (Test-Path "$cache\pending\update-info.json") { $listo = $true; break }; if ($j.HasExited) { Write-Host 'el juego se ha cerrado solo'; break } }
Write-Host "descargada: $listo a los $([int]((Get-Date) - $t0).TotalSeconds) s"
Mira 'antes de cerrar'
Get-Process 'Horda Cero' -ErrorAction SilentlyContinue | ForEach-Object { if ($_.MainWindowHandle -ne 0) { Write-Host "cierro la ventana: $($_.CloseMainWindow())" } }
for ($i = 0; $i -lt 40; $i++) { Start-Sleep 3; $v = Version; if ($i % 4 -eq 0) { Write-Host "$($i*3) s: $v · procesos: $((Get-Process | Where-Object { $_.ProcessName -match 'Horda|HordaCero' } | ForEach-Object { $_.ProcessName + ':' + $_.Id }) -join ', ')" } }
Mira 'al final'
Get-Content "$env:RUNNER_TEMP\juego.log" -ErrorAction SilentlyContinue | Select-Object -Last 30
