import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/auth/auth_controller.dart';
import '../core/config/project_info.dart';
import '../core/theme/app_theme.dart';
import '../features/about/about_screen.dart';

class AppDrawer extends StatelessWidget {
  const AppDrawer({
    super.key,
    required this.onPatients,
    required this.onRegister,
  });

  final VoidCallback onPatients;
  final VoidCallback onRegister;

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    return Drawer(
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            DrawerHeader(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [AppTheme.primaryDim, AppTheme.primary],
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.child_care, color: Colors.white, size: 36),
                  const Spacer(),
                  Text(
                    ProjectInfo.projectTitle,
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    auth.user?.displayName ?? 'Sesión activa',
                    style: const TextStyle(color: Colors.white70),
                  ),
                ],
              ),
            ),
            ListTile(
              leading: const Icon(Icons.people_alt_outlined),
              title: const Text('Pacientes'),
              onTap: () {
                Navigator.pop(context);
                onPatients();
              },
            ),
            ListTile(
              leading: const Icon(Icons.person_add_alt_1),
              title: const Text('Registrar paciente'),
              onTap: () {
                Navigator.pop(context);
                onRegister();
              },
            ),
            ListTile(
              leading: const Icon(Icons.info_outline),
              title: const Text('Acerca de...'),
              onTap: () {
                Navigator.pop(context);
                Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const AboutScreen()),
                );
              },
            ),
            const Spacer(),
            const Divider(),
            ListTile(
              leading: const Icon(Icons.logout),
              title: const Text('Cerrar sesión'),
              onTap: () async {
                Navigator.pop(context);
                await context.read<AuthController>().logout();
              },
            ),
          ],
        ),
      ),
    );
  }
}
