import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/auth/auth_controller.dart';
import 'core/cloud/cloud_activity_service.dart';
import 'core/theme/app_theme.dart';
import 'features/about/about_screen.dart';
import 'features/login/login_screen.dart';
import 'features/patients/patient_detail_screen.dart';
import 'features/patients/patient_form_screen.dart';
import 'features/patients/patients_list_screen.dart';
import 'widgets/app_drawer.dart';

class NeuroTempranoApp extends StatelessWidget {
  const NeuroTempranoApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NeuroTemprano',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      locale: const Locale('es'),
      supportedLocales: const [Locale('es'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: const _RootGate(),
    );
  }
}

class _RootGate extends StatelessWidget {
  const _RootGate();

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    if (auth.status == AuthStatus.unknown) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (auth.status != AuthStatus.authenticated) {
      return const LoginScreen();
    }
    return const _AuthenticatedShell();
  }
}

class _AuthenticatedShell extends StatefulWidget {
  const _AuthenticatedShell();

  @override
  State<_AuthenticatedShell> createState() => _AuthenticatedShellState();
}

class _AuthenticatedShellState extends State<_AuthenticatedShell> {
  final _listKey = GlobalKey<PatientsListScreenState>();
  final _nav = GlobalKey<NavigatorState>();

  void _openRegister() {
    context.read<CloudActivityService>().logEvent(
      event: 'open_register',
      screen: 'patient_form',
      actorRole: context.read<AuthController>().user?.role,
    );
    _nav.currentState?.push(
      MaterialPageRoute(
        builder: (_) => PatientFormScreen(
          onCreated: (id) {
            _listKey.currentState?.reload(page: 1);
            context.read<CloudActivityService>().logEvent(
              event: 'patient_created',
              screen: 'patient_form',
              actorRole: context.read<AuthController>().user?.role,
            );
            _nav.currentState?.pushReplacement(
              MaterialPageRoute(builder: (_) => PatientDetailScreen(patientId: id)),
            );
          },
        ),
      ),
    );
  }

  void _openPatients() {
    _nav.currentState?.popUntil((route) => route.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    return Navigator(
      key: _nav,
      onGenerateRoute: (settings) {
        return MaterialPageRoute(
          builder: (ctx) => PatientsListScreen(
            key: _listKey,
            drawer: AppDrawer(onPatients: _openPatients, onRegister: _openRegister),
            onAbout: () {
              _nav.currentState?.push(
                MaterialPageRoute(builder: (_) => const AboutScreen()),
              );
            },
            onRegister: _openRegister,
            onOpenDetail: (id) {
              context.read<CloudActivityService>().logEvent(
                event: 'open_detail',
                screen: 'patient_detail',
                actorRole: context.read<AuthController>().user?.role,
              );
              _nav.currentState?.push(
                MaterialPageRoute(builder: (_) => PatientDetailScreen(patientId: id)),
              );
            },
          ),
        );
      },
    );
  }
}
