import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/auth/auth_controller.dart';
import '../../core/network/api_exception.dart';
import '../../core/storage/local_prefs.dart';
import '../../core/theme/app_theme.dart';
import 'patient_form_validators.dart';
import 'patient_labels.dart';
import 'patient_models.dart';
import 'patients_repository.dart';

class PatientFormScreen extends StatefulWidget {
  const PatientFormScreen({super.key, required this.onCreated});

  final void Function(String patientId) onCreated;

  @override
  State<PatientFormScreen> createState() => _PatientFormScreenState();
}

class _PatientFormScreenState extends State<PatientFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _scroll = ScrollController();
  Timer? _draftTimer;
  int _step = 0;
  bool _saving = false;
  String? _error;
  TimeOfDay? _localCaptureTime;

  final _code = TextEditingController();
  final _birthDate = TextEditingController();
  String _sex = 'unknown';
  final _weeks = TextEditingController();
  final _days = TextEditingController();
  final _weight = TextEditingController();
  String _route = 'unknown';
  final _apgar1 = TextEditingController();
  final _apgar5 = TextEditingController();
  final _hospitalStay = TextEditingController();
  String? _nicu;
  String? _ventilation;
  String? _oxygen;
  String? _sepsis;
  String? _ivh;
  String? _pvl;
  final _observations = TextEditingController();
  String _dataOrigin = 'demo';
  final _sourceRef = TextEditingController();
  final _definitions = TextEditingController();
  final _dischargeDate = TextEditingController();
  final _oxygenDays = TextEditingController();
  final _headCm = TextEditingController();
  final _flags = <String, String?>{};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _restoreDraft());
    for (final c in [
      _code,
      _birthDate,
      _weeks,
      _days,
      _weight,
      _apgar1,
      _apgar5,
      _hospitalStay,
      _observations,
      _sourceRef,
      _definitions,
      _dischargeDate,
      _oxygenDays,
      _headCm,
    ]) {
      c.addListener(_scheduleDraftSave);
    }
  }

  void _scheduleDraftSave() {
    _draftTimer?.cancel();
    _draftTimer = Timer(const Duration(milliseconds: 450), _persistDraft);
  }

  Future<void> _restoreDraft() async {
    final prefs = context.read<LocalPrefs>();
    final draft = prefs.patientDraft;
    final time = prefs.draftLocalTime;
    if (time != null && time.contains(':')) {
      final parts = time.split(':');
      _localCaptureTime = TimeOfDay(
        hour: int.tryParse(parts[0]) ?? 0,
        minute: int.tryParse(parts[1]) ?? 0,
      );
    }
    if (draft == null) {
      setState(() {});
      return;
    }
    _code.text = draft['anonymousCode']?.toString() ?? '';
    _birthDate.text = draft['birthDate']?.toString() ?? '';
    _sex = draft['registeredSex']?.toString() ?? 'unknown';
    _weeks.text = draft['gestationalAgeWeeks']?.toString() ?? '';
    _days.text = draft['gestationalAgeDays']?.toString() ?? '';
    _weight.text = draft['birthWeightGrams']?.toString() ?? '';
    _route = draft['birthRoute']?.toString() ?? 'unknown';
    _apgar1.text = draft['apgarOneMinute']?.toString() ?? '';
    _apgar5.text = draft['apgarFiveMinutes']?.toString() ?? '';
    _hospitalStay.text = draft['hospitalStayDays']?.toString() ?? '';
    _nicu = draft['nicu'] as String?;
    _ventilation = draft['mechanicalVentilation'] as String?;
    _oxygen = draft['oxygenTherapy'] as String?;
    _sepsis = draft['sepsis'] as String?;
    _ivh = draft['intraventricularHemorrhage'] as String?;
    _pvl = draft['periventricularLeukomalacia'] as String?;
    _observations.text = draft['anonymizedObservations']?.toString() ?? '';
    final profile = draft['clinicalProfile'];
    if (profile is Map) {
      _dataOrigin = profile['dataOrigin']?.toString() ?? 'demo';
      _sourceRef.text = profile['sourceReference']?.toString() ?? '';
      _definitions.text = profile['definitionsVersion']?.toString() ?? '';
      _dischargeDate.text = profile['neonatalDischargeDate']?.toString() ?? '';
      _oxygenDays.text = profile['oxygenDurationDays']?.toString() ?? '';
      _headCm.text = profile['headCircumferenceCm']?.toString() ?? '';
    }
    if (mounted) setState(() {});
  }

  Future<void> _persistDraft() async {
    if (!mounted) return;
    final prefs = context.read<LocalPrefs>();
    final draft = <String, dynamic>{
      'anonymousCode': _code.text,
      'birthDate': _birthDate.text,
      'registeredSex': _sex,
      'gestationalAgeWeeks': _weeks.text,
      'gestationalAgeDays': _days.text,
      'birthWeightGrams': _weight.text,
      'birthRoute': _route,
      'apgarOneMinute': _apgar1.text,
      'apgarFiveMinutes': _apgar5.text,
      'hospitalStayDays': _hospitalStay.text,
      'nicu': _nicu,
      'mechanicalVentilation': _ventilation,
      'oxygenTherapy': _oxygen,
      'sepsis': _sepsis,
      'intraventricularHemorrhage': _ivh,
      'periventricularLeukomalacia': _pvl,
      'anonymizedObservations': _observations.text,
      'clinicalProfile': {
        'dataOrigin': _dataOrigin,
        'sourceReference': _sourceRef.text,
        'definitionsVersion': _definitions.text,
        'neonatalDischargeDate': _dischargeDate.text,
        'oxygenDurationDays': _oxygenDays.text,
        'headCircumferenceCm': _headCm.text,
      },
    };
    await prefs.savePatientDraft(draft);
    if (_localCaptureTime != null) {
      final t = _localCaptureTime!;
      await prefs.setDraftLocalTime(
        '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}',
      );
    }
  }

  @override
  void dispose() {
    _draftTimer?.cancel();
    _scroll.dispose();
    _code.dispose();
    _birthDate.dispose();
    _weeks.dispose();
    _days.dispose();
    _weight.dispose();
    _apgar1.dispose();
    _apgar5.dispose();
    _hospitalStay.dispose();
    _observations.dispose();
    _sourceRef.dispose();
    _definitions.dispose();
    _dischargeDate.dispose();
    _oxygenDays.dispose();
    _headCm.dispose();
    super.dispose();
  }

  bool _validateStep0() {
    final fields = [
      PatientFormValidators.anonymousCode(_code.text),
      PatientFormValidators.birthDate(_birthDate.text),
      PatientFormValidators.gestationalWeeks(_weeks.text),
      PatientFormValidators.gestationalDays(_days.text),
      PatientFormValidators.birthWeight(_weight.text),
      PatientFormValidators.apgarRequired(_apgar1.text),
      PatientFormValidators.apgarOptional(_apgar5.text),
    ];
    final errors = fields.whereType<String>().toList();
    if (errors.isNotEmpty || !(_formKey.currentState?.validate() ?? false)) {
      setState(() => _error = errors.isEmpty ? 'Completa o corrige los datos iniciales.' : errors.first);
      return false;
    }
    setState(() => _error = null);
    return true;
  }

  Future<void> _save() async {
    if (_saving) return;
    if (!_validateStep0()) {
      setState(() => _step = 0);
      return;
    }
    final stayError = PatientFormValidators.hospitalStay(_hospitalStay.text);
    final oxygenError = PatientFormValidators.oxygenDays(_oxygenDays.text);
    final headError = PatientFormValidators.headCircumference(_headCm.text);
    final refError = PatientFormValidators.optionalReference(_sourceRef.text);
    final defError = PatientFormValidators.optionalReference(_definitions.text);
    final dischargeError = PatientFormValidators.dischargeVsBirth(
      discharge: _dischargeDate.text,
      birth: _birthDate.text,
    );
    if (stayError != null ||
        oxygenError != null ||
        headError != null ||
        refError != null ||
        defError != null ||
        dischargeError != null) {
      setState(() {
        _step = 1;
        _error =
            stayError ??
            oxygenError ??
            headError ??
            refError ??
            defError ??
            dischargeError;
      });
      return;
    }

    final oxygenDays = PatientFormValidators.parseOptionalDouble(_oxygenDays.text);
    final profile = ClinicalProfile(
      dataOrigin: _dataOrigin,
      sourceReference: _sourceRef.text.trim().isEmpty ? null : _sourceRef.text.trim(),
      definitionsVersion: _definitions.text.trim().isEmpty ? null : _definitions.text.trim(),
      neonatalDischargeDate: _dischargeDate.text.trim().isEmpty
          ? null
          : _dischargeDate.text.trim(),
      oxygenDurationDays: oxygenDays,
      oxygenDurationUnit: oxygenDays == null ? null : 'days',
      headCircumferenceCm: PatientFormValidators.parseOptionalDouble(_headCm.text),
      flags: Map<String, String?>.from(_flags)..removeWhere((_, v) => v == null),
    );

    final request = CreatePatientRequest(
      anonymousCode: _code.text.trim(),
      birthDate: _birthDate.text.trim(),
      registeredSex: _sex,
      gestationalAgeWeeks: PatientFormValidators.parseOptionalInt(_weeks.text)!,
      gestationalAgeDays: PatientFormValidators.parseOptionalInt(_days.text)!,
      birthWeightGrams: PatientFormValidators.parseOptionalInt(_weight.text)!,
      birthRoute: _route,
      apgarOneMinute: PatientFormValidators.parseOptionalInt(_apgar1.text)!,
      apgarFiveMinutes: PatientFormValidators.parseOptionalInt(_apgar5.text),
      hospitalStayDays: PatientFormValidators.parseOptionalInt(_hospitalStay.text),
      nicu: _nicu,
      mechanicalVentilation: _ventilation,
      oxygenTherapy: _oxygen,
      sepsis: _sepsis,
      intraventricularHemorrhage: _ivh,
      periventricularLeukomalacia: _pvl,
      anonymizedObservations: _observations.text.trim().isEmpty
          ? null
          : _observations.text.trim(),
      clinicalProfile: profile,
    );

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final created = await context.read<PatientsRepository>().create(request);
      if (!mounted) return;
      await context.read<LocalPrefs>().clearPatientDraft();
      widget.onCreated(created.id);
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.isUnauthorized) {
        context.read<AuthController>().handleUnauthorized();
        return;
      }
      setState(() {
        _saving = false;
        _error = e.isConflict
            ? 'El código anónimo ya existe.'
            : e.isNetworkError
            ? 'Sin conexión: no se pudo guardar. No se reintentó automáticamente.'
            : e.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Registrar paciente'),
      ),
      body: Form(
        key: _formKey,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: Row(
                children: [
                  _StepChip(label: '1. Datos iniciales', active: _step == 0),
                  const SizedBox(width: 8),
                  _StepChip(label: '2. Antecedentes', active: _step == 1),
                ],
              ),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Material(
                  color: const Color(0xFFFFDAD6),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Text(_error!, style: const TextStyle(color: AppTheme.error)),
                  ),
                ),
              ),
            Expanded(
              child: ListView(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                children: [
                  if (_step == 0) ..._stepInitial() else ..._stepAntecedents(),
                ],
              ),
            ),
            SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                child: Row(
                  children: [
                    if (_step == 1)
                      Expanded(
                        child: OutlinedButton(
                          onPressed: _saving ? null : () => setState(() => _step = 0),
                          child: const Text('Anterior'),
                        ),
                      ),
                    if (_step == 1) const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton(
                        onPressed: _saving
                            ? null
                            : () {
                                if (_step == 0) {
                                  if (_validateStep0()) setState(() => _step = 1);
                                } else {
                                  _save();
                                }
                              },
                        child: _saving
                            ? const SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : Text(_step == 0 ? 'Continuar' : 'Guardar'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _stepInitial() {
    final timeLabel = _localCaptureTime == null
        ? 'Sin hora local'
        : _localCaptureTime!.format(context);
    return [
      ListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('Hora local de captura (solo dispositivo)'),
        subtitle: Text(timeLabel),
        trailing: const Icon(Icons.schedule),
        onTap: () async {
          final picked = await showTimePicker(
            context: context,
            initialTime: _localCaptureTime ?? TimeOfDay.now(),
          );
          if (picked != null) {
            setState(() => _localCaptureTime = picked);
            _scheduleDraftSave();
          }
        },
      ),
      const SizedBox(height: 8),
      TextFormField(
        controller: _code,
        decoration: const InputDecoration(
          labelText: 'Código anónimo *',
          helperText: '2–40 letras, números o guiones. Sin nombres ni CURP.',
        ),
        textCapitalization: TextCapitalization.characters,
        validator: PatientFormValidators.anonymousCode,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _birthDate,
        readOnly: true,
        decoration: const InputDecoration(
          labelText: 'Fecha de nacimiento *',
          helperText: 'AAAA-MM-DD (fecha de calendario)',
          suffixIcon: Icon(Icons.calendar_today_outlined),
        ),
        validator: PatientFormValidators.birthDate,
        onTap: () async {
          final picked = await showDatePicker(
            context: context,
            initialDate: DateTime.now().subtract(const Duration(days: 30)),
            firstDate: DateTime(2000),
            lastDate: DateTime.now(),
          );
          if (picked != null) {
            _birthDate.text =
                '${picked.year.toString().padLeft(4, '0')}-'
                '${picked.month.toString().padLeft(2, '0')}-'
                '${picked.day.toString().padLeft(2, '0')}';
          }
        },
      ),
      const SizedBox(height: 12),
      DropdownButtonFormField<String>(
        // ignore: deprecated_member_use
        value: _sex,
        decoration: const InputDecoration(labelText: 'Sexo registrado *'),
        items: registeredSexValues
            .map((v) => DropdownMenuItem(value: v, child: Text(sexLabels[v]!)))
            .toList(),
        onChanged: (v) => setState(() => _sex = v ?? 'unknown'),
      ),
      const SizedBox(height: 12),
      Row(
        children: [
          Expanded(
            child: TextFormField(
              controller: _weeks,
              decoration: const InputDecoration(labelText: 'Semanas EG *'),
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              validator: PatientFormValidators.gestationalWeeks,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: TextFormField(
              controller: _days,
              decoration: const InputDecoration(labelText: 'Días adicionales *'),
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              validator: PatientFormValidators.gestationalDays,
            ),
          ),
        ],
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _weight,
        decoration: const InputDecoration(labelText: 'Peso al nacer (g) *'),
        keyboardType: TextInputType.number,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        validator: PatientFormValidators.birthWeight,
      ),
      const SizedBox(height: 12),
      DropdownButtonFormField<String>(
        // ignore: deprecated_member_use
        value: _route,
        decoration: const InputDecoration(labelText: 'Vía de nacimiento *'),
        items: birthRouteValues
            .map((v) => DropdownMenuItem(value: v, child: Text(birthRouteLabels[v]!)))
            .toList(),
        onChanged: (v) => setState(() => _route = v ?? 'unknown'),
      ),
      const SizedBox(height: 12),
      Row(
        children: [
          Expanded(
            child: TextFormField(
              controller: _apgar1,
              decoration: const InputDecoration(labelText: 'Apgar 1 min *'),
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              validator: PatientFormValidators.apgarRequired,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: TextFormField(
              controller: _apgar5,
              decoration: const InputDecoration(
                labelText: 'Apgar 5 min',
                helperText: 'Vacío = sin dato',
              ),
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              validator: PatientFormValidators.apgarOptional,
            ),
          ),
        ],
      ),
    ];
  }

  List<Widget> _stepAntecedents() {
    return [
      TextFormField(
        controller: _hospitalStay,
        decoration: const InputDecoration(
          labelText: 'Hospitalización neonatal total (días)',
          helperText: 'Vacío = sin dato; 0 es un valor válido',
        ),
        keyboardType: TextInputType.number,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        validator: PatientFormValidators.hospitalStay,
      ),
      const SizedBox(height: 12),
      _triDropdown('UCIN', _nicu, (v) => setState(() => _nicu = v)),
      _triDropdown('Ventilación mecánica', _ventilation, (v) => setState(() => _ventilation = v)),
      _triDropdown('Oxigenoterapia', _oxygen, (v) => setState(() => _oxygen = v)),
      _triDropdown('Sepsis', _sepsis, (v) => setState(() => _sepsis = v)),
      _triDropdown(
        'Hemorragia intraventricular',
        _ivh,
        (v) => setState(() => _ivh = v),
      ),
      _triDropdown(
        'Leucomalacia periventricular',
        _pvl,
        (v) => setState(() => _pvl = v),
      ),
      const SizedBox(height: 8),
      Text('Procedencia y alta', style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 8),
      DropdownButtonFormField<String>(
        // ignore: deprecated_member_use
        value: _dataOrigin,
        decoration: const InputDecoration(labelText: 'Origen de los datos'),
        items: const [
          DropdownMenuItem(value: 'demo', child: Text('Demostración')),
          DropdownMenuItem(value: 'unknown', child: Text('Desconocido')),
          DropdownMenuItem(value: 'clinical', child: Text('Clínico')),
        ],
        onChanged: (v) => setState(() => _dataOrigin = v ?? 'demo'),
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _dischargeDate,
        readOnly: true,
        decoration: const InputDecoration(
          labelText: 'Fecha de alta neonatal',
          helperText: 'AAAA-MM-DD; no sustituye la fecha de captura',
        ),
        onTap: () async {
          final picked = await showDatePicker(
            context: context,
            initialDate: DateTime.now(),
            firstDate: DateTime(2000),
            lastDate: DateTime.now(),
          );
          if (picked != null) {
            _dischargeDate.text =
                '${picked.year.toString().padLeft(4, '0')}-'
                '${picked.month.toString().padLeft(2, '0')}-'
                '${picked.day.toString().padLeft(2, '0')}';
          }
        },
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _oxygenDays,
        decoration: const InputDecoration(
          labelText: 'Oxigenoterapia acumulada hasta el alta (días)',
          helperText: '0–365; vacío = sin dato (decimales permitidos, igual que en web)',
        ),
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        validator: PatientFormValidators.oxygenDays,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _sourceRef,
        decoration: const InputDecoration(labelText: 'Referencia interna'),
        validator: PatientFormValidators.optionalReference,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _definitions,
        decoration: const InputDecoration(labelText: 'Versión de definiciones'),
        validator: PatientFormValidators.optionalReference,
      ),
      const SizedBox(height: 12),
      TextFormField(
        controller: _headCm,
        decoration: const InputDecoration(labelText: 'Perímetro cefálico (cm)'),
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        validator: PatientFormValidators.headCircumference,
      ),
      const SizedBox(height: 12),
      ...clinicalFlagLabels.entries.map(
        (e) => _triDropdown(
          e.value,
          _flags[e.key],
          (v) => setState(() {
            if (v == null) {
              _flags.remove(e.key);
            } else {
              _flags[e.key] = v;
            }
          }),
        ),
      ),
      TextFormField(
        controller: _observations,
        decoration: const InputDecoration(
          labelText: 'Observaciones anonimizadas',
          alignLabelWithHint: true,
        ),
        minLines: 3,
        maxLines: 5,
      ),
    ];
  }

  Widget _triDropdown(String label, String? value, ValueChanged<String?> onChanged) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: DropdownButtonFormField<String?>(
        // ignore: deprecated_member_use
        value: value,
        decoration: InputDecoration(labelText: label),
        items: [
          const DropdownMenuItem<String?>(value: null, child: Text('Sin dato')),
          ...triStateValues.map(
            (v) => DropdownMenuItem<String?>(value: v, child: Text(triStateLabels[v]!)),
          ),
        ],
        onChanged: onChanged,
      ),
    );
  }
}

class _StepChip extends StatelessWidget {
  const _StepChip({required this.label, required this.active});

  final String label;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
        decoration: BoxDecoration(
          color: active ? AppTheme.primaryContainer : AppTheme.surface,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: active ? AppTheme.primary : AppTheme.surfaceHigh),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontWeight: FontWeight.w700,
            color: active ? AppTheme.primaryDim : AppTheme.onSurfaceVariant,
            fontSize: 13,
          ),
        ),
      ),
    );
  }
}
