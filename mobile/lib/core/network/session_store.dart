import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Persiste el token CSRF (no la contraseña ni el token de sesión HttpOnly).
class SessionStore {
  SessionStore({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _csrfKey = 'neurotemprano_csrf_token';
  static const _userJsonKey = 'neurotemprano_user_json';

  final FlutterSecureStorage _storage;

  Future<void> saveCsrf(String token) => _storage.write(key: _csrfKey, value: token);

  Future<String?> readCsrf() => _storage.read(key: _csrfKey);

  Future<void> saveUserJson(String json) => _storage.write(key: _userJsonKey, value: json);

  Future<String?> readUserJson() => _storage.read(key: _userJsonKey);

  Future<void> clear() async {
    await _storage.delete(key: _csrfKey);
    await _storage.delete(key: _userJsonKey);
  }
}
