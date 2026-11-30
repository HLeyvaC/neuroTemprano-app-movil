# Instructivo para ejecutar NeuroTemprano Mobile

Proyecto de entrega del curso **Desarrollo de Aplicaciones Móviles**.  
Estudiante: **Heriberto Leyva Castelo** · Expediente: **M19330597** · ITH · Periodo **2026-2**.

Este paquete incluye **solo**:

| Carpeta | Contenido |
| --- | --- |
| `mobile/` | App Flutter (Android) |
| `api/` | Backend NestJS + TypeORM |
| `docs/` | Informe DOCX, componentes y capturas |
| `scripts/` | Scripts PowerShell de arranque |

No incluye la web Angular ni el modelo Python de la tesis. La app móvil habla con NestJS; NestJS usa PostgreSQL. **Flutter no se conecta directo a la base.**

---

## 1. Qué va a ver

1. Login real (cookies de sesión + CSRF).  
2. Listado, búsqueda y registro de pacientes anonimizados.  
3. Detalle / historial en consulta.  
4. Pantalla **Acerca de…**  
5. Persistencia local (borrador) y bitácora en Firebase (si está configurado).

**Cuenta de demostración**

- Correo: `doctor@neurotemprano.demo`  
- Contraseña: `DoctorDemo123!`

---

## 2. Requisitos (Windows)

Instale o verifique:

1. **Docker Desktop** (recomendado para PostgreSQL) **o** PostgreSQL 16+ local  
2. **Node.js 20+** y **pnpm** (`npm install -g pnpm@11.22.0`)  
3. **Flutter estable** (3.24+ / 3.47 OK) con Android SDK  
4. Emulador Android o teléfono con depuración USB  

Comprobaciones rápidas en PowerShell:

```powershell
docker --version
node --version
pnpm --version
flutter doctor
```

---

## 3. Arranque rápido (3 scripts)

Abra **PowerShell** en la raíz de este proyecto:

```powershell
cd C:\ruta\a\neuroTemprano-app-movil
```

Si Windows bloquea los scripts:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
```

### Terminal A — preparar (solo la primera vez)

```powershell
.\scripts\01-preparar.ps1
```

Hace: Docker DB → `api/.env` → `pnpm install` → migraciones → semilla → `flutter pub get`.

### Terminal B — API (dejar abierta)

```powershell
.\scripts\02-iniciar-api.ps1
```

Espere el mensaje de Nest. Pruebe en el navegador:  
http://127.0.0.1:3000/api/health

### Terminal C — app móvil

```powershell
.\scripts\03-iniciar-mobile.ps1
```

El script intenta lanzar solo el emulador `Pixel_10_Pro_XL` si no hay Android conectado (puede tardar 1–2 minutos).  
También puede abrirlo manualmente: Android Studio → Device Manager → ▶, o:

```powershell
flutter emulators --launch Pixel_10_Pro_XL
```

En el emulador la API se alcanza como `http://10.0.2.2:3000/api` (ya va en el script).  
**Importante:** la API (`02-iniciar-api.ps1`) debe estar corriendo antes.

**Teléfono físico:** misma Wi‑Fi que el PC; en `api/.env` ponga `HOST=0.0.0.0` y reinicie la API; luego:

```powershell
$env:API_BASE_URL = "http://IP_DEL_PC:3000/api"
.\scripts\03-iniciar-mobile.ps1
```

---

## 4. Recorrido de demostración sugerido (5–8 min)

1. Abrir **Acerca de…** (datos del estudiante / materia).  
2. Iniciar sesión con la cuenta demo.  
3. Ver el listado y buscar por código.  
4. **Registrar** un paciente ficticio (ej. código `NT-PROF-001`, nacimiento `2025-02-14`, 30 semanas + 4 días, 1450 g).  
5. Abrir el **detalle**.  
6. Cerrar sesión y comprobar que ya no hay datos protegidos.  

Opcional: si Firebase está activo, en la consola Firebase → Firestore → colección `demo_activity`.

---

## 5. Documentos del curso

| Archivo | Descripción |
| --- | --- |
| `docs/INFORME-APP-MOVIL-FLUTTER.docx` | Informe académico |
| `docs/COMPONENTES.md` | Arquitectura de la app |
| `docs/capturas-app-movil/manual/` | Capturas de pantallas |
| `mobile/README.md` | Detalle técnico Flutter |
| `mobile/firebase/README.md` | Firebase (nube) |

---

## 6. Problemas frecuentes

| Síntoma | Qué revisar |
| --- | --- |
| `flutter run` no encuentra dispositivo | `flutter devices` / abrir emulador |
| Login falla / sin conexión | API arriba; URL `10.0.2.2` en emulador (no `localhost`) |
| `autentificación password falló` | Docker apagado y `.env` con `DemoLocal123`, pero tu PostgreSQL local tiene otra clave. **Solución:** enciende Docker Desktop y vuelve a `01-preparar.ps1`, **o** edita `api/.env` con tu `DB_PASSWORD` real y `DB_DATABASE=neurotemprano` (u otra base que exista). |
| Error de base / migraciones | Con Docker: `docker compose up -d` y `.\scripts\01-preparar.ps1`. Sin Docker: corrige `api/.env` y reintenta. |
| Puerto 5432 ocupado | El compose de este paquete usa **5433** a propósito. Si usas PostgreSQL de Windows, deja `DB_PORT=5432` en `.env`. |
| Firebase “no configurado” | La app igual funciona con NestJS; Firebase es bitácora opcional |

---

## 7. Alcance (qué no pide este paquete)

- No requiere el servicio Python/ML.  
- No incluye la app web Angular.  
- No publica PostgreSQL a Internet.  
- No genera diagnósticos ni categorías clínicas de riesgo en el móvil.

---

## 8. Contacto del entregable

- **Estudiante:** Heriberto Leyva Castelo (`M19330597`)  
- **Materia:** Desarrollo de Aplicaciones Móviles  
- **Profesor:** Oscar Mario Rodríguez Elias  
- **Institución:** Instituto Tecnológico de Hermosillo  
