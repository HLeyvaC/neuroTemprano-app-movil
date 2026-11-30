/// Configuración de red. La URL base se inyecta en compilación, sin secretos.
///
/// Ejemplo emulador Android:
/// `flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api`
class AppConfig {
  const AppConfig({required this.apiBaseUrl});

  final String apiBaseUrl;

  static const String _defaultBaseUrl = 'http://10.0.2.2:3000/api';

  factory AppConfig.fromEnvironment() {
    const raw = String.fromEnvironment('API_BASE_URL', defaultValue: _defaultBaseUrl);
    final normalized = raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
    return AppConfig(apiBaseUrl: normalized);
  }
}
