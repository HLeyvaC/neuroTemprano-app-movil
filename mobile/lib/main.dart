import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'core/auth/auth_controller.dart';
import 'core/auth/auth_repository.dart';
import 'core/cloud/cloud_activity_service.dart';
import 'core/config/app_config.dart';
import 'core/network/api_client.dart';
import 'core/network/session_store.dart';
import 'core/storage/local_prefs.dart';
import 'features/patients/patients_repository.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final config = AppConfig.fromEnvironment();
  final localPrefs = await LocalPrefs.create();
  await localPrefs.markAppOpened();

  final cloud = CloudActivityService();
  await cloud.initialize();

  final sessionStore = SessionStore();
  final api = ApiClient(config: config, sessionStore: sessionStore);
  await api.initialize();
  final authRepository = ApiAuthRepository(api: api, sessionStore: sessionStore);
  final authController = AuthController(repository: authRepository);
  api.onUnauthorized = authController.handleUnauthorized;
  await authController.bootstrap();

  runApp(
    MultiProvider(
      providers: [
        Provider<AppConfig>.value(value: config),
        Provider<ApiClient>.value(value: api),
        Provider<LocalPrefs>.value(value: localPrefs),
        // Must be PatientsRepository (interface), not ApiPatientsRepository —
        // screens call context.read<PatientsRepository>().
        Provider<PatientsRepository>.value(
          value: ApiPatientsRepository(api: api),
        ),
        ChangeNotifierProvider<CloudActivityService>.value(value: cloud),
        ChangeNotifierProvider<AuthController>.value(value: authController),
      ],
      child: const NeuroTempranoApp(),
    ),
  );
}
