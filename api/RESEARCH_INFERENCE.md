# Inferencia experimental desde NestJS

Angular llama a Nest bajo `/api`. Nest valida la entrada, conserva el contexto de la consulta y envía al servicio local Python `POST /predict` solo `schema_version`, `research_use_confirmed` y los seis `features`. Python carga el candidato congelado indicado en `NT_MODEL_DIR`; Nest valida que la respuesta corresponda a ese candidato de motor grueso y conserva la versión comunicada por Python. [Marco metodológico](../docs/ALCANCE_METODOLOGICO.md)

## Configuración y rutas

```dotenv
ML_API_URL=http://127.0.0.1:8001
ML_API_TIMEOUT_MS=3000
```

`ML_API_URL` se configura como HTTP local de loopback, sin rutas, parámetros ni credenciales. `ML_API_TIMEOUT_MS` acepta de 100 a 30000 ms y cubre conexión y lectura del cuerpo. La aplicación desactiva redirecciones. [Arranque](../README.md)

| Ruta | Entrada y persistencia |
| --- | --- |
| `POST /api/research/predictions` | Consulta independiente, compatible con `ml/examples/predict.json`. Acepta `is_simulated` en Nest para identificar ejemplos. Un éxito registra usuario, fecha, predictores, procedencia declarada, protocolo, momento y respuesta en `audit_events`. |
| `GET /api/research/predictions` | Historial de consultas independientes del usuario autenticado. |
| `GET /api/patients/:id/discharge-snapshot` | Instantánea inmutable del expediente accesible. |
| `POST /api/patients/:id/discharge-snapshot` | Guarda los predictores conocidos al alta con fecha/hora de disponibilidad, alta, cohorte, procedencia y declaración de origen. |
| `POST /api/patients/:id/research-predictions` | Requiere `{ "research_use_confirmed": true }`. Consulta el candidato con la instantánea del paciente y guarda el resultado en `discharge_predictions` con su auditoría. |
| `GET /api/patients/:id/research-predictions` | Historial con paciente, usuario, fecha, instantánea, predictores enviados, procedencia y respuesta guardada. |

Las rutas usan la sesión normal. Las consultas de expediente verifican el rol y el propietario antes de acceder al paciente; las operaciones `POST` requieren CSRF. El historial y la auditoría de inferencia conservan los antecedentes clínicos mínimos requeridos para la trazabilidad de la consulta sin credenciales. Las consultas fallidas carecen de resultado persistido. Las ediciones y los registros posteriores dejan intactas las consultas guardadas.

## Contrato científico

| Predictor | Regla de inferencia |
| --- | --- |
| `gestational_age_weeks` | Esencial, semanas decimales desde 20 hasta menos de 37. Si la captura contiene semanas y días explícitos, se usa semanas + días/7 con días entre 0 y 6. |
| `birth_weight_g` | Esencial, gramos, mayor que 0 y hasta 7000. |
| `apgar_5min` | Entero de 0 a 10 o `null`. |
| `sex` | `male`, `female` o `null`. |
| `hospitalization_days` | Hospitalización neonatal total, 0–365 días o `null`. |
| `oxygen_days` | Duración de oxigenoterapia en días capturados, 0–365 o `null`. |

Los faltantes opcionales se serializan como `null`; cero es un valor explícito. La unidad de `duration.O2` en el dataset de origen sigue siendo una hipótesis. La conversión de semanas y días de la captura local deja abierta la interpretación de los decimales originales. [Contrato Python](../ml/contracts/prediction.schema.json)

La respuesta Python incluye versión, esquema, target, horizonte, puntuación `research_score` de 0 a 1, estado, faltantes y las advertencias del manifiesto. Se conservan `clinical_risk_percent: null` y `clinical_approval: false`. El aviso de interfaz dice «Resultado experimental: no constituye un diagnóstico ni una probabilidad clínica validada». El contexto describe la consulta al alta y el seguimiento observado de edades heterogéneas.

## Errores HTTP

| Código | Situación |
| --- | --- |
| 200 / 201 | Consulta independiente o consulta vinculada al paciente, respectivamente. |
| 400 / 422 | Captura del expediente o confirmación inválida (400), entrada experimental inválida o predictor esencial ausente (422). |
| 401 / 403 / 404 | Sesión requerida, CSRF o rol insuficiente, o expediente inexistente o inaccesible. |
| 409 | Instantánea al alta ausente para la consulta del expediente, o conflicto al guardar la instantánea. |
| 502 / 503 / 504 | Respuesta inesperada de Python, servicio indisponible o espera agotada, respectivamente. |

Los mensajes del servicio se reducen a estados comprensibles. Los detalles internos de las respuestas fallidas de Python permanecen dentro del servicio. [Verificación de esta entrega](../docs/INFORME-ALINEACION-TESIS.md)

**Antecedentes de la etapa original. La implementación y las pruebas descritas a continuación corresponden a esa fecha.**

## Registro histórico del 26 de octubre de 2026

- `pnpm test --runInBand research-inference`: 35 pruebas pasaron. Son pruebas HTTP de Nest con DTO y guards reales; **fetch hacia Python y consulta de sesión son simulaciones explícitas**. Cubren solicitud válida, faltantes, tipos, rangos, propiedades adicionales, null, 422 upstream, error de conexión, 503, timeout, 502, sesión y CSRF, además de configuración.
- `pnpm test --runInBand`: 81 pruebas de API pasaron (incluidas las 35 nuevas).
- `pnpm build`: compilación Nest correcta.
- Comprobación real de Python `/health` y `/model-info`: candidato cargado `mi_motor_grueso_v001:logistic_regression_sigmoid`, esquema `nt-discharge-v0.1`, target `gross_motor_abnormal`, horizonte `observed_followup_mixed_ages_not_fixed_24_months`.
- Cliente `ResearchInferenceService` real → servicio Python activo, usando `ml/examples/predict.json` ficticio: respuesta validada con score `0.2520921651637503`, null clínico y aprobación clínica false. No hubo escritura en base de datos.

No se probó una sesión HTTP real completa de login → nueva ruta sobre la API en ejecución: esa parte se comprobó con el harness HTTP y las simulaciones descritas. No se ejecutaron migraciones, entrenamiento ni pruebas de navegador; no se modificó Angular en esta etapa ni se desplegó.

## Archivos de esta etapa

Nuevos: `src/research-inference/dto/research-prediction.dto.ts`, `ml-configuration.ts`, `research-inference.controller.ts`, `research-inference.service.ts`, `research-inference.module.ts` y `research-inference.spec.ts` dentro de `src/research-inference`, además de este documento.

Modificados: `src/app.module.ts` (registro del módulo), `src/config/env.validation.ts` (validación de configuración ML), `.env.example` (descripciones). El build también actualiza el archivo generado `tsconfig.build.tsbuildinfo` ya existente. Los demás cambios previos del workspace se conservaron.

Actualización posterior: Angular ya dispone del cliente y formulario en Investigación, con sesión/CSRF, versión, target, horizonte, faltantes y warnings. El investigador comunicó verificación en navegador de la consulta y del rechazo de datos esenciales faltantes; no es validación clínica. El apartado de pruebas anterior conserva lo comprobado en la etapa backend. Para utilizar pacientes registrados sigue pendiente revisar equivalencia y disponibilidad al alta y definir el uso de snapshots persistidos. Ninguna predicción se debe convertir en etiqueta verdadera.

