# Instala (o actualiza) Tundra con el último instalador compilado.
$setup = Join-Path $PSScriptRoot "src-tauri\target\release\bundle\nsis\Tundra_0.3.0_x64-setup.exe"
if (-not (Test-Path $setup)) { Write-Host "No encuentro el instalador. Compila primero con: npx tauri build"; exit 1 }

while (Get-Process tundra -ErrorAction SilentlyContinue) {
    Write-Host "Tundra sigue abierto (si no ves la ventana, está junto al reloj: clic derecho > Salir de Tundra)..."
    Start-Sleep -Seconds 2
}

Write-Host "Instalando Tundra..."
Start-Process $setup -ArgumentList "/S" -Wait

$exe = Join-Path $env:LOCALAPPDATA "Tundra\tundra.exe"
if (Test-Path $exe) {
    Write-Host "Listo: Tundra instalado en $exe"
    Write-Host "Búscalo en el menú Inicio como 'Tundra'."
} else {
    Write-Host "Algo falló: no encuentro $exe"
}
