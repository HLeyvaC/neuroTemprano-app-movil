import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/auth/auth_controller.dart';
import '../../core/cloud/cloud_activity_service.dart';
import '../../core/config/project_info.dart';
import '../../core/storage/local_prefs.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/brand_header.dart';

class AboutScreen extends StatefulWidget {
  const AboutScreen({super.key});

  @override
  State<AboutScreen> createState() => _AboutScreenState();
}

class _AboutScreenState extends State<AboutScreen> {
  @override
  void initState() {
    super.initState();
    final actorRole = context.read<AuthController>().user?.role;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<CloudActivityService>().logEvent(
        event: 'open_about',
        screen: 'about',
        actorRole: actorRole,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final cloud = context.watch<CloudActivityService>();
    final prefs = context.read<LocalPrefs>();
    final lastOpen = prefs.lastOpenIso;

    return Scaffold(
      appBar: AppBar(title: const Text('Acerca de...')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          const BrandHeader(
            title: ProjectInfo.projectTitle,
            subtitle: ProjectInfo.projectSubtitle,
          ),
          const SizedBox(height: 16),
          _CardBlock(
            title: 'Institución y materia',
            children: [
              _line('Institución', ProjectInfo.institution),
              _line('Programa', ProjectInfo.program),
              _line('Materia', ProjectInfo.course),
              _line('Profesor(a)', ProjectInfo.professor),
              _line('Periodo', ProjectInfo.academicPeriod),
            ],
          ),
          _CardBlock(
            title: 'Equipo y actividad',
            children: [
              _line('Estudiante', ProjectInfo.studentName),
              _line('Expediente', ProjectInfo.studentId),
              _line('Actividad', ProjectInfo.activity),
              _line('Fecha de entrega', ProjectInfo.deliveryDate),
              _line('Versión de la app', ProjectInfo.version),
            ],
          ),
          _CardBlock(
            title: 'Proyecto de tesis',
            children: [
              Text(
                ProjectInfo.thesisRelation,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 8),
              const Text(
                'Esta app móvil registra y consulta pacientes anonimizados mediante la API NestJS, '
                'compartiendo la misma base PostgreSQL del prototipo web. No genera diagnósticos '
                'ni categorías clínicas de riesgo.',
                style: TextStyle(color: AppTheme.onSurfaceVariant),
              ),
            ],
          ),
          _CardBlock(
            title: 'Almacenamiento y nube',
            children: [
              _line(
                'Remoto (tesis)',
                'NestJS + PostgreSQL (expedientes clínicos anonimizados)',
              ),
              _line(
                'Local',
                'SharedPreferences (borrador, correo recordado, última búsqueda)',
              ),
              _line(
                'Nube (Firebase)',
                cloud.isAvailable
                    ? 'Firestore activo · bitácora demo_activity'
                    : 'No configurado · ${cloud.lastError ?? 'ver firebase/README.md'}',
              ),
              if (lastOpen != null) _line('Última apertura local', lastOpen),
            ],
          ),
        ],
      ),
    );
  }

  Widget _line(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: AppTheme.primary,
              letterSpacing: 0.4,
            ),
          ),
          const SizedBox(height: 2),
          Text(value, style: const TextStyle(fontSize: 15, height: 1.35)),
        ],
      ),
    );
  }
}

class _CardBlock extends StatelessWidget {
  const _CardBlock({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w800,
                color: AppTheme.primaryDim,
              ),
            ),
            const SizedBox(height: 12),
            ...children,
          ],
        ),
      ),
    );
  }
}
