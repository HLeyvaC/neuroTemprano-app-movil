import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/core/auth/auth_controller.dart';
import 'package:neurotemprano_mobile/core/auth/auth_models.dart';
import 'package:neurotemprano_mobile/core/auth/auth_repository.dart';
import 'package:neurotemprano_mobile/core/network/api_exception.dart';

class _FakeAuthRepository implements AuthRepository {
  AuthUser? current;
  bool logoutCalled = false;
  ApiException? loginError;

  @override
  Future<AuthUser?> cachedUser() async => current;

  @override
  Future<AuthUser> login(String email, String password) async {
    if (loginError != null) throw loginError!;
    current = const AuthUser(
      id: 'u1',
      email: 'doctor@neurotemprano.demo',
      displayName: 'Doctor Demo',
      role: 'doctor',
    );
    return current!;
  }

  @override
  Future<void> logout() async {
    logoutCalled = true;
    current = null;
  }

  @override
  Future<AuthUser?> restoreSession() async => current;
}

void main() {
  test('login failure with 401 shows credentials message', () async {
    final repo = _FakeAuthRepository()
      ..loginError = ApiException(message: 'Credenciales inválidas.', statusCode: 401);
    final controller = AuthController(repository: repo);
    final ok = await controller.login('a@b.c', 'x');
    expect(ok, isFalse);
    expect(controller.status, AuthStatus.unauthenticated);
    expect(controller.errorMessage, 'Correo o contraseña incorrectos.');
  });

  test('handleUnauthorized clears authenticated session', () async {
    final repo = _FakeAuthRepository();
    final controller = AuthController(repository: repo);
    await controller.login('doctor@neurotemprano.demo', 'DoctorDemo123!');
    expect(controller.status, AuthStatus.authenticated);
    controller.handleUnauthorized();
    expect(controller.status, AuthStatus.unauthenticated);
    expect(controller.user, isNull);
    expect(controller.errorMessage, contains('sesión expiró'));
  });

  test('logout clears in-memory user', () async {
    final repo = _FakeAuthRepository();
    final controller = AuthController(repository: repo);
    await controller.login('doctor@neurotemprano.demo', 'DoctorDemo123!');
    await controller.logout();
    expect(repo.logoutCalled, isTrue);
    expect(controller.status, AuthStatus.unauthenticated);
    expect(controller.user, isNull);
  });
}
