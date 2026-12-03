import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/core/auth/auth_controller.dart';
import 'package:neurotemprano_mobile/core/auth/auth_models.dart';
import 'package:neurotemprano_mobile/core/auth/auth_repository.dart';
import 'package:neurotemprano_mobile/core/cloud/cloud_activity_service.dart';
import 'package:neurotemprano_mobile/core/network/api_exception.dart';
import 'package:neurotemprano_mobile/core/storage/local_prefs.dart';
import 'package:neurotemprano_mobile/features/about/about_screen.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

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

class _RecordingCloudActivity extends CloudActivityService {
  final events = <({String event, String screen, String? actorRole})>[];

  @override
  Future<void> logEvent({
    required String event,
    required String screen,
    String? actorRole,
  }) async {
    events.add((event: event, screen: screen, actorRole: actorRole));
  }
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

  testWidgets('About logs the active role', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await LocalPrefs.create();
    final auth = AuthController(repository: _FakeAuthRepository());
    final cloud = _RecordingCloudActivity();
    addTearDown(auth.dispose);
    addTearDown(cloud.dispose);
    await auth.bootstrap();

    Widget aboutPage() => MultiProvider(
      providers: [
        ChangeNotifierProvider<AuthController>.value(value: auth),
        ChangeNotifierProvider<CloudActivityService>.value(value: cloud),
        Provider<LocalPrefs>.value(value: prefs),
      ],
      child: const MaterialApp(home: AboutScreen()),
    );

    await tester.pumpWidget(aboutPage());
    await tester.pumpWidget(const SizedBox.shrink());
    await auth.login('doctor@neurotemprano.demo', 'test-password');
    await tester.pumpWidget(aboutPage());

    expect(cloud.events, [
      (event: 'open_about', screen: 'about', actorRole: null),
      (event: 'open_about', screen: 'about', actorRole: 'doctor'),
    ]);
  });
}
