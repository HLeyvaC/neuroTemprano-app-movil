# NeuroTemprano API

API local de investigación con NestJS, PostgreSQL y TypeORM. La inferencia usa el candidato congelado de motor grueso al alta y registra sus consultas experimentales. [Contrato de inferencia y trazabilidad](RESEARCH_INFERENCE.md)

## Ejecutar en local

Instala con `pnpm install --frozen-lockfile` desde `api`. Configura una base aislada a partir de `.env.example` con `DEMO_MODE=true`, `ML_API_URL=http://127.0.0.1:8001` y `ML_REAL_EXPORT_ENABLED=false`. TypeORM usa migraciones, con `synchronize=false` y `dropSchema=false`.

```powershell
pnpm migration:run
pnpm seed
pnpm start:dev
```

Con la configuración de ejemplo, salud en `http://127.0.0.1:3000/api/health` y Swagger en `http://127.0.0.1:3000/api/docs`. La guía raíz describe el arranque de Python y Angular. [Arranque completo](../README.md)

## Migraciones para este flujo

| Migración | Alcance |
| --- | --- |
| `1760000000000` a `1760000003000` | Esquema base de pacientes, seguimientos, historial y sesiones. |
| `1760000004000-ResearchCapture` | Antecedentes estructurados, Bayley documentado y registros de investigación existentes. |
| `1760000005000-DischargeSnapshots` | Instantáneas al alta y consultas de expediente inmutables. Conserva el indicador ficticio y permite Apgar a cinco minutos ausente. |
| `1760000006000-ObservedMotorFollowup` | Añade resultado instrumental genérico y referencia de procedencia como columnas anulables en seguimientos existentes. |

La migración de seguimiento es aditiva. Los campos históricos conservan su representación original. Aplica migraciones sobre la base aislada de prueba con los comandos anteriores. Confirma el destino de `DB_DATABASE` y la autorización correspondiente antes de modificar una instalación con información real. El resultado de esta entrega y la base que se utilizó constan en el [informe de alineación](../docs/INFORME-ALINEACION-TESIS.md).

## Sesión y permisos

El inicio de sesión normal usa `POST /api/auth/login` y cookies de sesión `HttpOnly`, con expiración y `SameSite=Strict`. Las mutaciones requieren la cabecera `X-CSRF-Token` correspondiente a la sesión. El médico consulta sus expedientes, el administrador consulta los accesibles por su rol y las consultas experimentales independientes son privadas del usuario. `DEMO_MODE=true` permite sembrar cuentas y expedientes ficticios; se mantienen los guards de sesión, roles y CSRF.

## Verificación

```powershell
pnpm test --runInBand
pnpm build
```

Las comprobaciones que requieren PostgreSQL deben usar una base aislada con las migraciones aplicadas. Las pruebas de transporte con respuestas simuladas y las comprobaciones con el candidato real se detallan en el [informe de alineación](../docs/INFORME-ALINEACION-TESIS.md).
