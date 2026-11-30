import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/auth/auth_controller.dart';
import '../../core/network/api_exception.dart';
import '../../core/storage/local_prefs.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/brand_header.dart';
import 'patient_labels.dart';
import 'patient_models.dart';
import 'patients_repository.dart';

class PatientsListScreen extends StatefulWidget {
  const PatientsListScreen({
    super.key,
    required this.onOpenDetail,
    required this.onRegister,
    required this.onAbout,
    this.drawer,
  });

  final void Function(String patientId) onOpenDetail;
  final VoidCallback onRegister;
  final VoidCallback onAbout;
  final Widget? drawer;

  @override
  State<PatientsListScreen> createState() => PatientsListScreenState();
}

class PatientsListScreenState extends State<PatientsListScreen> {
  final _search = TextEditingController();
  Timer? _debounce;
  bool _loading = true;
  String? _error;
  bool _network = false;
  PatientPage? _page;
  int _currentPage = 1;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final prefs = context.read<LocalPrefs>();
      _search.text = prefs.lastSearch;
      reload();
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  Future<void> reload({int? page}) async {
    final target = page ?? _currentPage;
    setState(() {
      _loading = true;
      _error = null;
      _network = false;
      _currentPage = target;
    });
    try {
      final result = await context.read<PatientsRepository>().list(
        page: target,
        search: _search.text,
      );
      if (!mounted) return;
      setState(() {
        _page = result;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.isUnauthorized) {
        context.read<AuthController>().handleUnauthorized();
        return;
      }
      setState(() {
        _loading = false;
        _error = e.message;
        _network = e.isNetworkError;
      });
    }
  }

  void _onSearchChanged(String value) {
    context.read<LocalPrefs>().setLastSearch(value);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => reload(page: 1));
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    final page = _page;
    return Scaffold(
      drawer: widget.drawer,
      appBar: AppBar(
        title: const Text('Pacientes'),
        actions: [
          IconButton(
            tooltip: 'Acerca de',
            onPressed: widget.onAbout,
            icon: const Icon(Icons.info_outline),
          ),
          IconButton(
            tooltip: 'Actualizar',
            onPressed: _loading ? null : () => reload(),
            icon: const Icon(Icons.refresh),
          ),
          PopupMenuButton<String>(
            onSelected: (value) async {
              if (value == 'logout') await auth.logout();
              if (value == 'about') widget.onAbout();
            },
            itemBuilder: (_) => [
              const PopupMenuItem(value: 'about', child: Text('Acerca de...')),
              PopupMenuItem(
                value: 'logout',
                child: Text('Cerrar sesión (${auth.user?.displayName ?? ''})'),
              ),
            ],
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: widget.onRegister,
        icon: const Icon(Icons.person_add_alt_1),
        label: const Text('Registrar'),
      ),
      body: Column(
        children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: BrandHeader(
              compact: true,
              title: 'Expedientes',
              subtitle: 'Consulta y registro anonimizado',
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              controller: _search,
              decoration: const InputDecoration(
                labelText: 'Buscar por código',
                prefixIcon: Icon(Icons.search),
              ),
              textInputAction: TextInputAction.search,
              onChanged: _onSearchChanged,
              onSubmitted: (_) => reload(page: 1),
            ),
          ),
          Expanded(child: _buildBody(page)),
        ],
      ),
    );
  }

  Widget _buildBody(PatientPage? page) {
    if (_loading && page == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && page == null) {
      return _StateMessage(
        icon: _network ? Icons.wifi_off : Icons.error_outline,
        title: _network ? 'Sin conexión' : 'No fue posible cargar el listado',
        detail: _error!,
        actionLabel: 'Reintentar',
        onAction: () => reload(),
      );
    }
    if (page == null || page.items.isEmpty) {
      return _StateMessage(
        icon: Icons.inbox_outlined,
        title: 'Sin pacientes',
        detail: _search.text.trim().isEmpty
            ? 'Aún no hay registros accesibles. Puedes registrar un paciente ficticio de prueba.'
            : 'Ningún código coincide con la búsqueda.',
        actionLabel: 'Registrar paciente',
        onAction: widget.onRegister,
      );
    }
    return RefreshIndicator(
      onRefresh: () => reload(),
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 96),
        itemCount: page.items.length + 1,
        itemBuilder: (context, index) {
          if (index == page.items.length) {
            return _PaginationBar(
              page: page.page,
              totalPages: page.totalPages,
              total: page.total,
              onPrev: page.page > 1 ? () => reload(page: page.page - 1) : null,
              onNext: page.page < page.totalPages ? () => reload(page: page.page + 1) : null,
            );
          }
          final patient = page.items[index];
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              title: Text(
                patient.anonymousCode,
                style: const TextStyle(fontWeight: FontWeight.w700, color: AppTheme.primaryDim),
              ),
              subtitle: Text(
                '${formatCalendarDate(patient.birthDate)} · '
                '${patient.gestationalAgeWeeks} sem + ${patient.gestationalAgeDays} d · '
                '${patient.birthWeightGrams} g',
              ),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => widget.onOpenDetail(patient.id),
            ),
          );
        },
      ),
    );
  }
}

class _PaginationBar extends StatelessWidget {
  const _PaginationBar({
    required this.page,
    required this.totalPages,
    required this.total,
    this.onPrev,
    this.onNext,
  });

  final int page;
  final int totalPages;
  final int total;
  final VoidCallback? onPrev;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Row(
        children: [
          Text('Pág. $page/$totalPages · $total', style: Theme.of(context).textTheme.bodySmall),
          const Spacer(),
          IconButton(onPressed: onPrev, icon: const Icon(Icons.chevron_left)),
          IconButton(onPressed: onNext, icon: const Icon(Icons.chevron_right)),
        ],
      ),
    );
  }
}

class _StateMessage extends StatelessWidget {
  const _StateMessage({
    required this.icon,
    required this.title,
    required this.detail,
    required this.actionLabel,
    required this.onAction,
  });

  final IconData icon;
  final String title;
  final String detail;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 48, color: AppTheme.onSurfaceVariant),
            const SizedBox(height: 12),
            Text(title, style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 8),
            Text(detail, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            FilledButton(onPressed: onAction, child: Text(actionLabel)),
          ],
        ),
      ),
    );
  }
}
