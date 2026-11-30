# NeuroTemprano Mobile

Aplicación Flutter complementaria del prototipo de tesis. Consume la API NestJS existente (`/api`) con la misma base PostgreSQL que el sistema web. No se conecta a PostgreSQL ni guarda expedientes en local.

Descripción de la arquitectura y pantallas: [COMPONENTES.md](COMPONENTES.md).  
Informe académico de la materia: [docs/INFORME-APP-MOVIL-FLUTTER.md](../docs/INFORME-APP-MOVIL-FLUTTER.md).  
Firebase (nube): [firebase/README.md](firebase/README.md).

## Endpoints utilizados

Prefijo real: `/api` (puerto por defecto `3000`). Autenticación por cookies de sesión `HttpOnly` (`neurotemprano_session`) y CSRF (`neurotemprano_csrf` + cabecera `X-CSRF-Token` en mutaciones). No usa JWT.

| Método | Ruta | Cuerpo / query | Respuesta |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | `{ email, password }` | usuario + `csrfToken`; Set-Cookie de sesión y CSRF |
| `GET` | `/auth/me` | — | usuario de la sesión |
| `POST` | `/auth/logout` | `{}` + CSRF | `{ ok: true }` |
| `GET` | `/patients` | `page`, `pageSize`, `search?` | `{ items, total, page, pageSize, totalPages }` |
| `POST` | `/patients` | DTO de alta (código, fechas, EG, Apgar, antecedentes…) + CSRF | paciente creado (`id`, …) |
| `GET` | `/patients/:id` | — | expediente + `assessments` + `history` |
| `GET` | `/patients/:id/discharge-snapshot` | — | instantánea al alta o `null` |

Cuenta de demostración (semilla API, `DEMO_MODE=true`): `doctor@neurotemprano.demo` / `DoctorDemo123!`.

## Requisitos

- Flutter estable (probado con 3.47 / Dart 3.13)
- Android SDK / emulador o dispositivo
- API NestJS en ejecución (`pnpm --dir api start:dev`)

## Instalación (PowerShell)

```powershell
cd mobile
flutter pub get
```

## API_BASE_URL

Se configura en compilación/ejecución, sin secretos:

```powershell
# Emulador Android (10.0.2.2 = loopback del equipo anfitrión)
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api

# Dispositivo físico en la misma red privada (ejemplo)
flutter run --dart-define=API_BASE_URL=http://192.168.1.20:3000/api
```

Por defecto, si omites el define, se usa `http://10.0.2.2:3000/api`.

### Emulador Android

1. Arranca la API en el anfitrión (`HOST=127.0.0.1`, `PORT=3000` en `api/.env`).
2. Verifica `http://127.0.0.1:3000/api/health` en el PC.
3. Ejecuta Flutter con el define de `10.0.2.2` anterior.
4. No uses `localhost` desde el emulador: apunta al emulador mismo, no al PC.

### Dispositivo Android físico

1. PC y teléfono en la misma red privada (Wi‑Fi local).
2. En `api/.env`, para escuchar en la LAN: `HOST=0.0.0.0` (sigue siendo red privada; no publiques Internet ni abras PostgreSQL).
3. Obtén la IPv4 del PC (`ipconfig`) y úsala en `API_BASE_URL`.
4. Firewall de Windows debe permitir TCP 3000 en red privada.
5. HTTP claro solo está permitido en builds de depuración (`network_security_config` debug-overrides).

### Backend privado con HTTPS

```powershell
flutter run --dart-define=API_BASE_URL=https://tu-host-privado/api
```

La app no desactiva la validación de certificados HTTPS.

## Pruebas y análisis

```powershell
cd mobile
flutter analyze
flutter test
```

Integración real contra NestJS (API en `http://127.0.0.1:3000/api`, migraciones aplicadas y `DEMO_MODE=true`):

```powershell
cd mobile
$env:RUN_API_INTEGRATION = '1'
$env:API_BASE_URL = 'http://127.0.0.1:3000/api'
flutter test test/api_integration_smoke_test.dart
```

Si el listado o el alta responden 500 por columnas faltantes, aplica migraciones aditivas en la base de demostración: `pnpm --dir api migration:run`.

## APK de pruebas

```powershell
cd mobile
flutter build apk --debug --dart-define=API_BASE_URL=http://10.0.2.2:3000/api
# Salida: build\app\outputs\flutter-apk\app-debug.apk
```

Para un teléfono físico, genera el APK con la IP LAN correspondiente.

## Dependencias relevantes

| Paquete | Motivo |
| --- | --- |
| `dio` + `cookie_jar` + `dio_cookie_manager` | Cliente HTTP con cookies de sesión NestJS |
| `flutter_secure_storage` | Persistencia del token CSRF (no contraseñas) |
| `path_provider` | Almacén del jar de cookies |
| `provider` | Estado de autenticación |
| `intl` / `flutter_localizations` | Fechas y textos en español |

## Alcance de esta versión

Incluye: login/logout real, listado con búsqueda y paginación, registro y detalle/historial en consulta.

No incluye: edición/borrado, nuevas valoraciones, predicciones, notificaciones, exportación, almacenamiento offline ni sincronización.
