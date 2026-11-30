# Inicia la API NestJS en modo desarrollo.
# Deja esta ventana abierta.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location "$root\api"

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
}

Write-Host "API en http://127.0.0.1:3000/api" -ForegroundColor Cyan
Write-Host "Salud: http://127.0.0.1:3000/api/health" -ForegroundColor Cyan
Write-Host "Swagger: http://127.0.0.1:3000/api/docs" -ForegroundColor Cyan
pnpm start:dev
