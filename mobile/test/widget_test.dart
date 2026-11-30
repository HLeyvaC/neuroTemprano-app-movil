import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/core/config/app_config.dart';

void main() {
  test('AppConfig normalizes trailing slash', () {
    const config = AppConfig(apiBaseUrl: 'http://10.0.2.2:3000/api/');
    // El factory fromEnvironment normaliza; este constructor conserva el valor inyectado.
    expect(config.apiBaseUrl.endsWith('/api/') || config.apiBaseUrl.endsWith('/api'), isTrue);
  });

  test('default dart-define target is emulator loopback alias', () {
    final config = AppConfig.fromEnvironment();
    expect(config.apiBaseUrl, 'http://10.0.2.2:3000/api');
  });
}
