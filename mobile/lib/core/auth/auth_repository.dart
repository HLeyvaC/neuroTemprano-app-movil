import 'dart:convert';

import '../network/api_client.dart';
import '../network/api_exception.dart';
import '../network/session_store.dart';
import 'auth_models.dart';

abstract class AuthRepository {
  Future<AuthUser> login(String email, String password);
  Future<AuthUser?> restoreSession();
  Future<void> logout();
  Future<AuthUser?> cachedUser();
}

class ApiAuthRepository implements AuthRepository {
  ApiAuthRepository({required ApiClient api, required SessionStore sessionStore})
    : _api = api,
      _sessionStore = sessionStore;

  final ApiClient _api;
  final SessionStore _sessionStore;

  @override
  Future<AuthUser> login(String email, String password) async {
    final result = await _api.postJson(
      '/auth/login',
      body: {'email': email.trim(), 'password': password},
      parse: (data) => LoginResult.fromJson(Map<String, dynamic>.from(data as Map)),
    );
    await _api.saveCsrf(result.csrfToken);
    await _sessionStore.saveUserJson(jsonEncode(result.user.toJson()));
    return result.user;
  }

  @override
  Future<AuthUser?> restoreSession() async {
    try {
      final user = await _api.getJson(
        '/auth/me',
        parse: (data) => AuthUser.fromJson(Map<String, dynamic>.from(data as Map)),
      );
      await _sessionStore.saveUserJson(jsonEncode(user.toJson()));
      return user;
    } on ApiException catch (e) {
      if (e.isUnauthorized || e.isNetworkError) {
        return null;
      }
      rethrow;
    }
  }

  @override
  Future<void> logout() async {
    try {
      await _api.postJson('/auth/logout', body: {}, parse: (_) => null);
    } on ApiException {
      // Limpia localmente aunque el servidor ya haya invalidado la sesión.
    } finally {
      await _api.clearSessionArtifacts();
    }
  }

  @override
  Future<AuthUser?> cachedUser() async {
    final raw = await _sessionStore.readUserJson();
    if (raw == null || raw.isEmpty) return null;
    try {
      return AuthUser.fromJson(Map<String, dynamic>.from(jsonDecode(raw) as Map));
    } catch (_) {
      return null;
    }
  }
}
