# Inicia la app Flutter en Android.
# Si no hay dispositivo/emulador encendido, intenta lanzar Pixel_10_Pro_XL.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location "$root\mobile"

$api = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { "http://10.0.2.2:3000/api" }

function Get-AndroidDeviceId {
  $json = flutter devices --machine 2>$null | Out-String
  if (-not $json) { return $null }
  try {
    $devices = $json | ConvertFrom-Json
  } catch {
    return $null
  }
  $android = @(
    $devices |
      Where-Object {
        $_.targetPlatform -like 'android*' -or
        $_.emulator -eq $true -or
        ("$($_.id)" -like 'emulator-*')
      }
  )
  if ($android.Count -gt 0) { return [string]$android[0].id }
  return $null
}

Write-Host "Dispositivos actuales:" -ForegroundColor Cyan
flutter devices
Write-Host ""

$device = Get-AndroidDeviceId
if (-not $device) {
  Write-Host "No hay Android activo. Lanzando emulador Pixel_10_Pro_XL..." -ForegroundColor Yellow
  flutter emulators --launch Pixel_10_Pro_XL
  Write-Host "Esperando a que el emulador arranque (puede tardar 1-2 min)..." -ForegroundColor Yellow
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 5
    $device = Get-AndroidDeviceId
    if ($device) {
      Write-Host "Emulador listo: $device" -ForegroundColor Green
      break
    }
    Write-Host "  ... aun no aparece ($([math]::Round(($i+1)*5)) s)"
  }
}

if (-not $device) {
  Write-Host @"

No se detecto Android.
Opciones:
  1) Abre Android Studio -> Device Manager -> Play
  2) O ejecuta: flutter emulators --launch Pixel_10_Pro_XL
  3) Luego vuelve a correr este script.

Si ya ves emulator-5554 en 'flutter devices', ejecuta manualmente:
  cd mobile
  flutter run -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000/api

"@ -ForegroundColor Red
  exit 1
}

Write-Host "API_BASE_URL=$api" -ForegroundColor Cyan
Write-Host "Dispositivo=$device" -ForegroundColor Cyan
Write-Host "Cuenta: doctor@neurotemprano.demo / DoctorDemo123!" -ForegroundColor Green
flutter run -d $device --dart-define=API_BASE_URL=$api
