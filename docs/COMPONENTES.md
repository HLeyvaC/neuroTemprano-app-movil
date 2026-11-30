# Componentes principales de NeuroTemprano Mobile

Documento de orientación sobre la estructura de la app Flutter en `mobile/`. La aplicación es un cliente del backend NestJS existente: no habla con PostgreSQL ni mantiene una copia local de expedientes.

## Visión general

```
Flutter (UI + estado)
    │  HTTP (cookies de sesión + CSRF)
    ▼
NestJS API  (/api)
    │
    ▼
PostgreSQL  (misma base que el sistema web Angular)
```

El código se organiza en dos capas:

| Capa | Ubicación | Rol |
| --- | --- | --- |
| **Núcleo (`core/`)** | configuración, red, autenticación, tema | Infraestructura compartida |
| **Funcionalidades (`features/`)** | login y pacientes | Pantallas y lógica de dominio |

La inyección de dependencias se hace en `main.dart` con **Provider**. Las pantallas no llaman a HTTP directamente: usan repositorios y el cliente API centralizado.

---

## Arranque y shell

### `main.dart`

Punto de entrada. Construye:

1. `AppConfig` (URL base desde `--dart-define=API_BASE_URL`)
2. `SessionStore` (almacenamiento seguro del token CSRF)
3. `ApiClient` (Dio + cookies)
4. `ApiAuthRepository` y `AuthController`
5. `PatientsRepository`

Restaura la sesión con `GET /auth/me` antes de mostrar la UI. Si la sesión expiró, redirige al login.

### `app.dart`

Define `NeuroTempranoApp` (tema, localización en español) y el flujo de navegación:

- Sin sesión → `LoginScreen`
- Con sesión → listado de pacientes, desde el cual se abre el registro y el detalle

---

## Núcleo (`lib/core/`)

### Configuración — `config/app_config.dart`

Lee `API_BASE_URL` en tiempo de compilación. Valor por defecto para emulador Android: `http://10.0.2.2:3000/api`. No contiene secretos ni credenciales de base de datos.

### Red — `network/`

| Archivo | Función |
| --- | --- |
| `api_client.dart` | Cliente HTTP único. Gestiona cookies de sesión, añade `X-CSRF-Token` en POST/PATCH/DELETE y traduce errores de red o HTTP a `ApiException`. |
| `api_exception.dart` | Error tipado (`isUnauthorized`, `isConflict`, `isNetworkError`) para mensajes claros en la UI. |
| `session_store.dart` | Persiste el token CSRF con `flutter_secure_storage`. **No guarda contraseñas.** Al cerrar sesión se borran CSRF, cookies y datos en memoria. |

Flujo de sesión con el backend:

1. Login → el servidor envía cookies `neurotemprano_session` (HttpOnly) y `neurotemprano_csrf`, más `csrfToken` en el cuerpo.
2. Mutaciones → el cliente reenvía cookies y la cabecera `X-CSRF-Token`.
3. Respuesta 401 → se limpia la sesión y se vuelve al login.

### Autenticación — `auth/`

| Archivo | Función |
| --- | --- |
| `auth_models.dart` | `AuthUser` y resultado de login (incluye `csrfToken`). |
| `auth_repository.dart` | Contrato `AuthRepository` e implementación `ApiAuthRepository` (`/auth/login`, `/auth/me`, `/auth/logout`). |
| `auth_controller.dart` | Estado observable (`Provider`): usuario actual, carga, errores, login, logout y sesión vencida. |

### Tema — `theme/app_theme.dart`

Paleta alineada con la web (`#005ac2`, superficies claras, tipografía Material 3). Textos de interfaz en español.

---

## Persistencia y nube

| Pieza | Ubicación | Rol |
| --- | --- | --- |
| Local | `core/storage/local_prefs.dart` | SharedPreferences: borrador, correo, búsqueda, hora local |
| Nube | `core/cloud/cloud_activity_service.dart` | Firebase Firestore (`demo_activity`), sin datos clínicos |
| Remoto tesis | NestJS / PostgreSQL | Expedientes vía `ApiClient` |

## Funcionalidades (`lib/features/`)

### Acerca de — `features/about/`

**`about_screen.dart`** — Portada académica: institución, materia, estudiante, tesis, estado de Firebase. Datos editables en `core/config/project_info.dart`.

### Login — `features/login/`

**`login_screen.dart`**

- Formulario de correo y contraseña contra la API real.
- Indicador de carga y mensajes ante credenciales incorrectas o fallo de red.
- Un acceso simulado no abre rutas protegidas: sin cookies válidas la API responde 401.

### Pacientes — `features/patients/`

| Archivo | Función |
| --- | --- |
| `patient_models.dart` | Modelos tipados del contrato NestJS (`Patient`, `CreatePatientRequest`, `PatientDetail`, valoraciones, historial, instantánea al alta). Conserva `null` frente a cero. |
| `patient_labels.dart` | Etiquetas en español (sexo, vía de nacimiento, sí/no/sin dato). |
| `patient_form_validators.dart` | Validación de cliente equivalente al formulario web y al DTO (código, fechas, EG 22–36, Apgar, etc.). |
| `patients_repository.dart` | Acceso a listado, alta, detalle e instantánea de alta vía `ApiClient`. |
| `patients_list_screen.dart` | Listado paginado, búsqueda por código, pull-to-refresh, estados vacío/error/sin conexión y botón de registro. |
| `patient_form_screen.dart` | Alta en dos pasos (datos iniciales → antecedentes). Bloquea doble envío mientras guarda; solo navega al detalle si el servidor confirma la creación. |
| `patient_detail_screen.dart` | Consulta del expediente: datos iniciales, antecedentes, alta si existe, seguimiento motor e historial. Distingue “sin registros” de “error al consultar”. |

---

## Pantallas y recorrido

```
Login
  └─► Listado de pacientes
        ├─► Registrar paciente (formulario) ─► Detalle del nuevo id
        └─► Detalle / historial (solo lectura en esta versión)
```

Operaciones **no** incluidas en esta versión: edición o borrado de pacientes, nuevas valoraciones, predicciones, notificaciones, exportación ni sincronización sin conexión.

---

## Dependencias relevantes

| Paquete | Uso en la arquitectura |
| --- | --- |
| `dio` + `cookie_jar` + `dio_cookie_manager` | HTTP y cookies de sesión NestJS |
| `flutter_secure_storage` | Token CSRF |
| `path_provider` | Persistencia del jar de cookies |
| `provider` | Estado de autenticación |
| `flutter_localizations` / `intl` | UI en español |

---

## Relación con el resto del proyecto

| Componente del repositorio | Relación con la app móvil |
| --- | --- |
| `api/` (NestJS) | Única fuente de verdad de datos y permisos |
| `web/` (Angular) | Misma API y mismos pacientes; la app no modifica Angular |
| `ml/` (Python) | Fuera del alcance móvil; registrar un paciente no dispara inferencia |

Para instalación, `API_BASE_URL`, emulador, dispositivo físico y APK, ver [README.md](README.md).
