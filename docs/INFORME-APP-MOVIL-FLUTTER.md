# Informe de la aplicación móvil NeuroTemprano

> Completa los campos entre corchetes y sustituye los logos antes de la entrega. Adjunta el enlace o exportación de Figma y las capturas de pantalla en la carpeta `docs/capturas-app-movil/`.
>
> **Versión Word:** [INFORME-APP-MOVIL-FLUTTER.docx](INFORME-APP-MOVIL-FLUTTER.docx)

---

## Portada

| | |
| --- | --- |
| **Institución** | Instituto Tecnológico de Hermosillo |
| **Programa** | Maestría en Ciencias de la Computación |
| **Materia** | Desarrollo de Aplicaciones Móviles |
| **Profesor(a)** | Oscar Mario Rodríguez Elias |
| **Estudiante** | Heriberto Leyva Castelo |
| **Expediente** | M19330597 |
| **Actividad** | Proyecto integrador: cliente móvil conectado a API NestJS y PostgreSQL |
| **Periodo** | 2026-2 |
| **Fecha** | 9-diciembre-2026 |

**Logo institucional:** insertar el escudo del Instituto Tecnológico de Hermosillo.

**Título del trabajo:** NeuroTemprano Mobile — cliente Flutter para registro y consulta de pacientes anonimizados.

---

## Índice de contenido

1. [Introducción](#1-introducción)
2. [Desarrollo](#2-desarrollo)
   - [2.1 Requerimientos funcionales y no funcionales](#21-requerimientos-funcionales-y-no-funcionales)
   - [2.2 Propuesta de diseño (Figma)](#22-propuesta-de-diseño-figma)
   - [2.3 Descripción detallada del desarrollo](#23-descripción-detallada-del-desarrollo)
   - [2.4 Evidencia de funcionamiento (manual de usuario)](#24-evidencia-de-funcionamiento-manual-de-usuario)
3. [Conclusiones](#3-conclusiones)
4. [Referencias y anexos](#4-referencias-y-anexos)

---

## 1. Introducción

NeuroTemprano es un prototipo de investigación de tesis sobre el desarrollo motor en niños prematuros. El ecosistema incluye una aplicación web (Angular), una API (NestJS + PostgreSQL) y un módulo experimental de aprendizaje automático (Python).

La aplicación móvil desarrollada en **Flutter** actúa como cliente complementario: permite al personal autorizado **iniciar sesión**, **listar**, **registrar** y **consultar** pacientes anonimizados contra la **misma API y base de datos** del sistema web. No se conecta directamente a PostgreSQL ni sustituye el backend.

Este informe documenta el cumplimiento de los requisitos de la materia (interfaces, captura de datos, navegación, estado, persistencia local/remota y servicio en la nube), la relación con el proyecto de tesis y el uso de la aplicación.

---

## 2. Desarrollo

### 2.1 Requerimientos funcionales y no funcionales

#### Funcionales

| ID | Requerimiento | Cumplimiento |
| --- | --- | --- |
| RF01 | Iniciar y cerrar sesión con cuentas del backend | `LoginScreen` + cookies/CSRF NestJS |
| RF02 | Listar pacientes con búsqueda y paginación | `PatientsListScreen` → `GET /patients` |
| RF03 | Registrar paciente (texto, números, fechas, hora local) | `PatientFormScreen` en dos pasos |
| RF04 | Consultar detalle e historial motor | `PatientDetailScreen` |
| RF05 | Página Acerca de… (materia, estudiante, proyecto) | `AboutScreen` + `ProjectInfo` |
| RF06 | Navegación entre múltiples ventanas | Drawer, rutas push, login ↔ shell |
| RF07 | Persistencia remota de expedientes | NestJS → PostgreSQL |
| RF08 | Persistencia local de borrador y preferencias | `SharedPreferences` (`LocalPrefs`) |
| RF09 | Servicio en la nube | Firebase Cloud Firestore (bitácora `demo_activity`) |
| RF10 | Gestión de estado | `Provider` (`AuthController`, `CloudActivityService`) |

#### No funcionales

| ID | Requerimiento | Cumplimiento |
| --- | --- | --- |
| RNF01 | Interfaz en español | Textos y localizaciones `es` |
| RNF02 | Identidad visual coherente con la web | Paleta `#005ac2`, encabezado de marca |
| RNF03 | Sin diagnósticos ni categorías clínicas de riesgo en móvil | Detalle solo informativo |
| RNF04 | No almacenar contraseñas | Solo CSRF en almacenamiento seguro; correo opcional en prefs |
| RNF05 | Configuración de API sin secretos en código | `--dart-define=API_BASE_URL=...` |
| RNF06 | Prioridad Android | Proyecto `mobile/` con APK de depuración |

### 2.2 Propuesta de diseño (Figma)

**Entregable Figma (obligatorio para la materia):** crea un archivo Figma con al menos:

1. Portada / splash con marca NeuroTemprano  
2. Login  
3. Listado de pacientes  
4. Formulario de registro (paso 1 y paso 2)  
5. Detalle de expediente  
6. Acerca de…  

**Enlace Figma:** `[PEGAR URL DEL ARCHIVO FIGMA AQUÍ]`

**Sugerencia de frame:** Android (por ejemplo 360×800). Usa la paleta:

- Primario: `#005AC2`
- Primario oscuro: `#004FAB`
- Contenedor: `#D8E7FF`
- Texto: `#2A3439`
- Fondo: `#F0F4F7`

Exporta las pantallas a PNG y colócalas en `docs/capturas-app-movil/figma/`.

### 2.3 Descripción detallada del desarrollo

#### Arquitectura

```
mobile/lib/
  core/          → config, red, auth, storage local, Firebase, tema
  features/      → login, patients, about
  widgets/       → BrandHeader, AppDrawer
```

- **Presentación:** pantallas Flutter Material 3  
- **Estado:** `Provider` / `ChangeNotifier`  
- **Datos remotos tesis:** `ApiClient` (Dio + cookies + CSRF) → NestJS  
- **Datos locales:** `LocalPrefs` (SharedPreferences)  
- **Nube:** `CloudActivityService` (Firestore), opcional si hay claves Firebase  

Detalle de componentes: [mobile/COMPONENTES.md](../mobile/COMPONENTES.md).

#### Elementos visuales

- Gradientes y tipografías jerárquicas en login y listado  
- `BrandHeader` con marca dibujada (`CustomPainter`)  
- Tarjetas, iconografía Material y contraste sobre fondo `#F0F4F7`  
- Drawer lateral para organizar la navegación  

#### Captura de datos

| Tipo | Ejemplo en la app |
| --- | --- |
| Texto | Código anónimo, observaciones, correo |
| Números | Semanas/días EG, peso, Apgar, estancia |
| Fechas | Nacimiento y alta (`DatePicker`, formato `AAAA-MM-DD`) |
| Horas | Hora local de captura del borrador (`TimePicker`, solo dispositivo) |
| Selección | Sexo, vía de nacimiento, sí/no/sin dato |

#### Múltiples ventanas y navegación

Login → Listado → Registro / Detalle / Acerca de…, con regreso mediante AppBar y menú lateral.

#### Persistencia

| Ámbito | Tecnología | Contenido |
| --- | --- | --- |
| Remoto (tesis) | NestJS + PostgreSQL | Pacientes e historial |
| Local | SharedPreferences | Borrador, correo recordado, búsqueda, hora local |
| Nube | Firebase Firestore | Eventos de uso sin datos clínicos |

#### Evidencia visual del desarrollo

Insertar aquí capturas (o referencias a archivos) de:

1. Estructura de carpetas `mobile/lib`  
2. Login con encabezado de marca  
3. Drawer y listado  
4. Formulario (fecha y hora)  
5. Detalle  
6. Acerca de…  
7. Consola Firebase (colección `demo_activity`), si aplica  

Carpeta sugerida: `docs/capturas-app-movil/desarrollo/`.

### 2.4 Evidencia de funcionamiento (manual de usuario)

#### Requisitos previos

1. PostgreSQL y API NestJS en ejecución (`pnpm --dir api start:dev`).  
2. Migraciones y semilla aplicadas.  
3. Emulador o dispositivo Android.  
4. Comando típico:

```powershell
cd mobile
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api
```

Cuenta de prueba: `doctor@neurotemprano.demo` / `DoctorDemo123!`

#### Paso 1 — Acerca de… (desde login)

1. Abre la app.  
2. Pulsa **Acerca de...**.  
3. Revisa institución, materia, estudiante, relación con la tesis y estado de Firebase.  

*[Captura: acerca_desde_login.png]*

#### Paso 2 — Iniciar sesión

1. Escribe el correo (puede estar recordado) y la contraseña.  
2. Opcional: marca **Recordar correo**.  
3. Pulsa **Iniciar sesión**.  

*[Captura: login.png]*

#### Paso 3 — Listado de pacientes

1. Observa el encabezado visual y la lista.  
2. Usa el menú ☰ para navegar.  
3. Busca por código; tira hacia abajo para actualizar.  

*[Captura: listado.png]*

#### Paso 4 — Registrar paciente

1. Pulsa **Registrar**.  
2. Indica **hora local de captura** (TimePicker).  
3. Completa datos iniciales (código, fecha, EG, peso, Apgar…).  
4. Continúa a antecedentes (hospitalización, oxigenoterapia, fecha de alta…).  
5. Pulsa **Guardar**. Solo si el servidor confirma, se abre el detalle.  

*[Capturas: formulario_paso1.png, formulario_paso2.png]*

#### Paso 5 — Consultar detalle

1. Desde el listado, toca un paciente.  
2. Revisa datos iniciales, antecedentes, alta (si existe) e historial motor.  

*[Captura: detalle.png]*

#### Paso 6 — Cerrar sesión

1. Menú → **Cerrar sesión**.  
2. La app vuelve al login; las rutas protegidas dejan de mostrar datos.  

*[Captura: logout.png]*

#### Paso 7 — Comprobar persistencia

- **Remota:** el paciente creado en Flutter aparece en el sistema web Angular.  
- **Local:** si abandonas el formulario a medias y vuelves, el borrador se restaura.  
- **Nube:** con Firebase configurado, en Firestore aparece `demo_activity` al abrir pantallas.  

---

## 3. Conclusiones

Se entregó una aplicación Flutter alineada con el prototipo de tesis NeuroTemprano, que reutiliza la autenticación y los pacientes del backend NestJS/PostgreSQL. Cumple los criterios de la materia en interfaces, captura heterogénea de datos, navegación multipantalla, gestión de estado con Provider, persistencia local y remota, página Acerca de… y un servicio en la nube (Firebase Firestore) separado del expediente clínico.

Trabajo futuro: configurar Firebase del estudiante en el proyecto de entrega, completar metadatos académicos en `project_info.dart`, adjuntar el archivo Figma y las capturas finales, y —si el profesor lo requiere— ampliar la bitácora en la nube o añadir mapas.

---

## 4. Referencias y anexos

- Código: `mobile/`  
- Componentes: [mobile/COMPONENTES.md](../mobile/COMPONENTES.md)  
- Instalación: [mobile/README.md](../mobile/README.md)  
- Firebase: [mobile/firebase/README.md](../mobile/firebase/README.md)  
- API: [api/README.md](../api/README.md)  
- Tesis / alcance: [docs/ALCANCE_METODOLOGICO.md](ALCANCE_METODOLOGICO.md)  

### Anexo A — Matriz rápida rúbrica ↔ app

| Criterio de la materia | Dónde está |
| --- | --- |
| App Flutter relacionada con tesis | Cliente de NeuroTemprano |
| Visualización / estilos / organización | Tema, BrandHeader, cards, drawer |
| Captura texto, números, fechas, horas | Formulario + login |
| Múltiples ventanas + navegación | Login, listado, alta, detalle, acerca de |
| Acerca de… | `AboutScreen` |
| Gestión de estado | Provider |
| Persistencia local y/o remota | SharedPreferences + NestJS/PostgreSQL |
| Servicio en la nube | Firebase Firestore |

### Anexo B — Checklist antes de imprimir / PDF

- [ ] Logos en portada  
- [ ] Datos de materia, profesor y estudiante  
- [ ] URL de Figma  
- [ ] Capturas del manual insertadas  
- [ ] Firebase configurado o justificado en Acerca de…  
- [ ] Exportar este Markdown a PDF/Word si lo pide el profesor  
