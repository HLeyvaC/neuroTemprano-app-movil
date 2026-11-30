# Firebase (servicio en la nube)

La app usa **Cloud Firestore** para una bitácora de demostración (`demo_activity`): pantalla visitada y marca de tiempo. **No** sube expedientes clínicos ni contraseñas. Los pacientes siguen en NestJS + PostgreSQL.

## Estado actual

- Proyecto: `neurotemprano-mobile`
- App Android registrada: `mx.tesis.neurotemprano.neurotemprano_mobile`
- Cloud Firestore: base `(default)` activa (modo nativo)
- Archivos generados: `lib/firebase_options.dart`, `android/app/google-services.json`


En **Acerca de...** verás si Firestore está activo. La app sigue funcionando con NestJS aunque la nube falle.
