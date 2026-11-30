import 'package:flutter/foundation.dart';

import '../network/api_exception.dart';
import 'auth_models.dart';
import 'auth_repository.dart';

enum AuthStatus { unknown, authenticated, unauthenticated }

class AuthController extends ChangeNotifier {
  AuthController({required AuthRepository repository}) : _repository = repository;

  final AuthRepository _repository;

  AuthStatus status = AuthStatus.unknown;
  AuthUser? user;
  String? errorMessage;
  bool busy = false;

  Future<void> bootstrap() async {
    busy = true;
    notifyListeners();
    try {
      final restored = await _repository.restoreSession();
      if (restored != null) {
        user = restored;
        status = AuthStatus.authenticated;
      } else {
        user = null;
        status = AuthStatus.unauthenticated;
      }
    } on ApiException catch (e) {
      user = null;
      status = AuthStatus.unauthenticated;
      errorMessage = e.message;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<bool> login(String email, String password) async {
    busy = true;
    errorMessage = null;
    notifyListeners();
    try {
      user = await _repository.login(email, password);
      status = AuthStatus.authenticated;
      return true;
    } on ApiException catch (e) {
      user = null;
      status = AuthStatus.unauthenticated;
      if (e.statusCode == 401) {
        errorMessage = 'Correo o contraseña incorrectos.';
      } else {
        errorMessage = e.message;
      }
      return false;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    busy = true;
    notifyListeners();
    await _repository.logout();
    user = null;
    status = AuthStatus.unauthenticated;
    errorMessage = null;
    busy = false;
    notifyListeners();
  }

  void handleUnauthorized() {
    if (status == AuthStatus.unauthenticated) return;
    user = null;
    status = AuthStatus.unauthenticated;
    errorMessage = 'La sesión expiró. Inicia sesión de nuevo.';
    notifyListeners();
  }
}
