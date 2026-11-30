# Prepara dependencias, base de datos, migraciones y semilla.
# Ejecutar desde la raíz:  .\scripts\01-preparar.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "==> 1/5 PostgreSQL" -ForegroundColor Cyan
$dockerOk = $false
if (Get-Command docker -ErrorAction SilentlyContinue) {
  docker info 1>$null 2>$null
  if ($LASTEXITCODE -eq 0) { $dockerOk = $true }
}

if ($dockerOk) {
  Write-Host "Docker disponible: levantando contenedor en puerto 5433..." -ForegroundColor Green
  docker compose up -d
  Start-Sleep -Seconds 4
  if (-not (Test-Path "api\.env")) {
    Copy-Item "api\.env.example" "api\.env"
  }
  # Forzar credenciales Docker en .env (sin tocar otros valores a mano)
  $envText = Get-Content "api\.env" -Raw
  $envText = $envText -replace '(?m)^DB_PORT=.*', 'DB_PORT=5433'
  $envText = $envText -replace '(?m)^DB_PASSWORD=.*', 'DB_PASSWORD=DemoLocal123'
  $envText = $envText -replace '(?m)^DB_DATABASE=.*', 'DB_DATABASE=neurotemprano_movil'
  $envText = $envText -replace '(?m)^DB_USERNAME=.*', 'DB_USERNAME=neurotemprano_app'
  Set-Content "api\.env" $envText -Encoding UTF8
} else {
  Write-Host "Docker no esta disponible. Se usara PostgreSQL local del puerto 5432." -ForegroundColor Yellow
  Write-Host "Asegurate de que api\.env tenga DB_PASSWORD correcta (la de tu instalacion)." -ForegroundColor Yellow
  if (-not (Test-Path "api\.env")) {
    Copy-Item "api\.env.example" "api\.env"
    Write-Host "Creado api\.env desde .env.example — EDITA DB_PASSWORD antes de continuar." -ForegroundColor Red
    Write-Host "Luego vuelve a ejecutar este script." -ForegroundColor Red
    exit 1
  }
}

Write-Host "==> 2/5 Revisar api/.env" -ForegroundColor Cyan
Get-Content "api\.env" | Select-String -Pattern '^(DB_|DEMO|PORT)=' | ForEach-Object {
  if ($_ -match 'PASSWORD=') { 'DB_PASSWORD=********' } else { $_.Line }
}

Write-Host "==> 3/5 Instalar dependencias API (pnpm)" -ForegroundColor Cyan
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
  npm install -g pnpm@11.22.0
}
pnpm --dir api install --frozen-lockfile

Write-Host "==> 4/5 Migraciones y semilla" -ForegroundColor Cyan
pnpm --dir api migration:run
pnpm --dir api seed

Write-Host "==> 5/5 Dependencias Flutter" -ForegroundColor Cyan
if (-not (Get-Command flutter -ErrorAction SilentlyContinue)) {
  throw "Flutter no esta en el PATH."
}
Push-Location mobile
flutter pub get
Pop-Location

Write-Host ""
Write-Host "Listo. Siguiente: .\scripts\02-iniciar-api.ps1" -ForegroundColor Green
Write-Host "Cuenta demo: doctor@neurotemprano.demo / DoctorDemo123!" -ForegroundColor Green
