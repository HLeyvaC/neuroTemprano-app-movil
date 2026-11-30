import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/auth/auth_controller.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/app_theme.dart';
import 'patient_labels.dart';
import 'patient_models.dart';
import 'patients_repository.dart';

class PatientDetailScreen extends StatefulWidget {
  const PatientDetailScreen({super.key, required this.patientId});

  final String patientId;

  @override
  State<PatientDetailScreen> createState() => _PatientDetailScreenState();
}

class _PatientDetailScreenState extends State<PatientDetailScreen> {
  bool _loading = true;
  String? _error;
  bool _network = false;
  PatientDetail? _patient;
  DischargeSnapshot? _discharge;
  String? _dischargeError;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
      _network = false;
      _dischargeError = null;
    });
    final repo = context.read<PatientsRepository>();
    try {
      final detail = await repo.detail(widget.patientId);
      DischargeSnapshot? snapshot;
      String? snapError;
      try {
        snapshot = await repo.dischargeSnapshot(widget.patientId);
      } on ApiException catch (e) {
        snapError = e.message;
      }
      if (!mounted) return;
      setState(() {
        _patient = detail;
        _discharge = snapshot;
        _dischargeError = snapError;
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_patient?.anonymousCode ?? 'Expediente'),
        actions: [
          IconButton(onPressed: _loading ? null : _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(_network ? Icons.wifi_off : Icons.error_outline, size: 48),
              const SizedBox(height: 12),
              Text(
                _network ? 'Sin conexión' : 'Error al consultar el expediente',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 8),
              Text(_error!, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: _load, child: const Text('Reintentar')),
            ],
          ),
        ),
      );
    }
    final patient = _patient!;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
      children: [
        if (patient.isSimulated == true)
          const Padding(
            padding: EdgeInsets.only(bottom: 12),
            child: Text(
              'Expediente marcado como simulado o de demostración. Datos ficticios.',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
        _Section(
          title: 'Datos iniciales',
          children: [
            _kv('Fecha de nacimiento', formatCalendarDate(patient.birthDate)),
            _kv('Sexo registrado', sexLabels[patient.registeredSex] ?? patient.registeredSex),
            _kv(
              'Edad gestacional',
              '${patient.gestationalAgeWeeks} semanas y ${patient.gestationalAgeDays} días',
            ),
            _kv('Peso al nacer', '${patient.birthWeightGrams} g'),
            _kv('Vía de nacimiento', birthRouteLabels[patient.birthRoute] ?? patient.birthRoute),
            _kv(
              'Apgar',
              '${displayValue(patient.apgarOneMinute)} al minuto · '
              '${displayValue(patient.apgarFiveMinutes)} a los cinco minutos',
            ),
          ],
        ),
        _Section(
          title: 'Antecedentes neonatales',
          children: [
            _kv(
              'Hospitalización neonatal total',
              patient.hospitalStayDays == null
                  ? 'Sin dato'
                  : '${patient.hospitalStayDays} días',
            ),
            _kv('UCIN', triStateLabel(patient.nicu)),
            _kv('Ventilación', triStateLabel(patient.mechanicalVentilation)),
            _kv('Oxigenoterapia', triStateLabel(patient.oxygenTherapy)),
            _kv(
              'Oxigenoterapia acumulada hasta el alta',
              displayValue(patient.clinicalProfile?.oxygenDurationDays),
            ),
            _kv('Sepsis', triStateLabel(patient.sepsis)),
            _kv('Hemorragia intraventricular', triStateLabel(patient.intraventricularHemorrhage)),
            _kv(
              'Leucomalacia periventricular',
              triStateLabel(patient.periventricularLeukomalacia),
            ),
            if (patient.clinicalProfile?.neonatalDischargeDate != null)
              _kv(
                'Fecha de alta',
                formatCalendarDate(patient.clinicalProfile!.neonatalDischargeDate!),
              ),
          ],
        ),
        if (patient.clinicalProfile != null)
          _Section(
            title: 'Procedencia',
            children: [
              _kv('Origen', patient.clinicalProfile!.dataOrigin),
              _kv('Referencia', displayValue(patient.clinicalProfile!.sourceReference)),
              _kv(
                'Versión de definiciones',
                displayValue(patient.clinicalProfile!.definitionsVersion),
              ),
              _kv(
                'Perímetro cefálico',
                patient.clinicalProfile!.headCircumferenceCm == null
                    ? 'Sin dato'
                    : '${patient.clinicalProfile!.headCircumferenceCm} cm',
              ),
            ],
          ),
        _Section(
          title: 'Datos del alta (instantánea)',
          children: [
            if (_dischargeError != null)
              Text('Error al consultar el alta: $_dischargeError',
                  style: const TextStyle(color: AppTheme.error))
            else if (_discharge == null)
              const Text('Sin registros de instantánea al alta.')
            else ...[
              _kv('Cohorte', displayValue(_discharge!.cohort.isEmpty ? null : _discharge!.cohort)),
              _kv('Momento del alta', _discharge!.predictionAt),
              _kv('Datos disponibles desde', _discharge!.featuresAvailableAt),
              _kv('Simulado', _discharge!.isSimulated ? 'Sí' : 'No'),
            ],
          ],
        ),
        _Section(
          title: 'Historial de seguimiento motor',
          children: [
            if (patient.assessments.isEmpty)
              const Text('Sin registros de seguimiento motor.')
            else
              ...patient.assessments.map(_assessmentTile),
          ],
        ),
        if (patient.anonymizedObservations != null &&
            patient.anonymizedObservations!.trim().isNotEmpty)
          _Section(
            title: 'Observaciones',
            children: [Text(patient.anonymizedObservations!)],
          ),
        _Section(
          title: 'Eventos del expediente',
          children: [
            if (patient.history.isEmpty)
              const Text('Sin eventos registrados.')
            else
              ...patient.history.map(
                (e) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    '${formatCalendarDate(e.occurredOn)} · ${e.eventType}'
                    '${e.description == null || e.description!.isEmpty ? '' : ' — ${e.description}'}',
                  ),
                ),
              ),
          ],
        ),
        const Padding(
          padding: EdgeInsets.only(top: 8),
          child: Text(
            'Esta vista es de consulta. No muestra categorías clínicas de riesgo ni predicciones.',
            style: TextStyle(color: AppTheme.onSurfaceVariant, fontSize: 13),
          ),
        ),
      ],
    );
  }

  Widget _assessmentTile(MotorAssessment a) {
    final observed = a.observedResult;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.surfaceLow,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            formatCalendarDate(a.assessmentDate),
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          Text(
            'Edad cronológica: ${formatAgeBreakdown(weeks: a.chronologicalAge.weeks, remainingDays: a.chronologicalAge.remainingDays, beforeTerm: a.chronologicalAge.beforeTerm)}',
          ),
          Text(
            'Edad corregida: ${formatAgeBreakdown(weeks: a.correctedAge.weeks, remainingDays: a.correctedAge.remainingDays, beforeTerm: a.correctedAge.beforeTerm)}',
          ),
          if (observed != null) ...[
            Text('Instrumento: ${observed.instrument}'
                '${observed.instrumentEdition == null || observed.instrumentEdition!.isEmpty ? '' : ' (${observed.instrumentEdition})'}'),
            Text('Dominio: ${observed.domain}'),
            Text('Resultado observado: ${observed.result}'
                '${observed.unitOrScale == null || observed.unitOrScale!.isEmpty ? '' : ' · ${observed.unitOrScale}'}'),
          ],
          if (a.motorObservations.trim().isNotEmpty)
            Text('Observaciones: ${a.motorObservations}'),
          if (a.sourceReference != null && a.sourceReference!.isNotEmpty)
            Text('Referencia: ${a.sourceReference}'),
        ],
      ),
    );
  }

  Widget _kv(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 2,
            child: Text(label, style: const TextStyle(color: AppTheme.onSurfaceVariant)),
          ),
          Expanded(flex: 3, child: Text(value, style: const TextStyle(fontWeight: FontWeight.w600))),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.children});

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
                color: AppTheme.primaryDim,
                fontWeight: FontWeight.w700,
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
