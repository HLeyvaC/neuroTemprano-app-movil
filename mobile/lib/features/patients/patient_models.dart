// Modelos alineados con el contrato NestJS / Angular (sin inventar campos).

const registeredSexValues = ['female', 'male', 'intersex', 'unknown'];
const birthRouteValues = ['vaginal', 'cesarean', 'unknown'];
const triStateValues = ['yes', 'no', 'unknown'];

const clinicalFlagKeys = <String>[
  'maternalDiabetes',
  'preeclampsia',
  'maternalHypothyroidism',
  'prematureRuptureOfMembranes',
  'intrauterineGrowthRestriction',
  'pregnancyComplication',
  'maternalMedicationExposure',
  'pneumothorax',
  'necrotizingEnterocolitis',
  'patentDuctusArteriosus',
  'jaundice',
  'meningitis',
  'seizures',
  'bronchopulmonaryDysplasia',
  'resuscitationAtBirth',
  'surfactant',
  'nonInvasiveVentilation',
  'congenitalAnomaly',
  'cultureNegativeSepsis',
];

class ClinicalProfile {
  ClinicalProfile({
    required this.dataOrigin,
    this.sourceReference,
    this.definitionsVersion,
    this.neonatalDischargeDate,
    this.oxygenDurationDays,
    this.oxygenDurationUnit,
    this.headCircumferenceCm,
    this.bloodCulture,
    this.csfCulture,
    this.maternalUltrasound,
    this.resuscitationType,
    Map<String, String?>? flags,
  }) : flags = flags ?? {};

  final String dataOrigin;
  final String? sourceReference;
  final String? definitionsVersion;
  final String? neonatalDischargeDate;
  final num? oxygenDurationDays;
  final String? oxygenDurationUnit;
  final num? headCircumferenceCm;
  final String? bloodCulture;
  final String? csfCulture;
  final String? maternalUltrasound;
  final String? resuscitationType;
  final Map<String, String?> flags;

  factory ClinicalProfile.fromJson(Map<String, dynamic>? json) {
    if (json == null) {
      return ClinicalProfile(dataOrigin: 'unknown');
    }
    final flags = <String, String?>{};
    for (final key in clinicalFlagKeys) {
      final value = json[key];
      if (value is String) flags[key] = value;
    }
    return ClinicalProfile(
      dataOrigin: json['dataOrigin'] as String? ?? 'unknown',
      sourceReference: json['sourceReference'] as String?,
      definitionsVersion: json['definitionsVersion'] as String?,
      neonatalDischargeDate: json['neonatalDischargeDate'] as String?,
      oxygenDurationDays: json['oxygenDurationDays'] as num?,
      oxygenDurationUnit: json['oxygenDurationUnit'] as String?,
      headCircumferenceCm: json['headCircumferenceCm'] as num?,
      bloodCulture: json['bloodCulture'] as String?,
      csfCulture: json['csfCulture'] as String?,
      maternalUltrasound: json['maternalUltrasound'] as String?,
      resuscitationType: json['resuscitationType'] as String?,
      flags: flags,
    );
  }

  /// Omite nulos opcionales; no convierte ausencias en cero.
  Map<String, dynamic> toJson() {
    final map = <String, dynamic>{'dataOrigin': dataOrigin};
    void put(String key, Object? value) {
      if (value != null) map[key] = value;
    }

    put('sourceReference', _emptyToNull(sourceReference));
    put('definitionsVersion', _emptyToNull(definitionsVersion));
    put('neonatalDischargeDate', _emptyToNull(neonatalDischargeDate));
    put('oxygenDurationDays', oxygenDurationDays);
    put('oxygenDurationUnit', oxygenDurationUnit);
    put('headCircumferenceCm', headCircumferenceCm);
    put('bloodCulture', bloodCulture);
    put('csfCulture', csfCulture);
    put('maternalUltrasound', maternalUltrasound);
    put('resuscitationType', resuscitationType);
    for (final entry in flags.entries) {
      if (entry.value != null) map[entry.key] = entry.value;
    }
    return map;
  }
}

String? _emptyToNull(String? value) {
  if (value == null) return null;
  final trimmed = value.trim();
  return trimmed.isEmpty ? null : trimmed;
}

class Patient {
  Patient({
    required this.id,
    required this.anonymousCode,
    required this.birthDate,
    required this.registeredSex,
    required this.gestationalAgeWeeks,
    required this.gestationalAgeDays,
    required this.birthWeightGrams,
    required this.birthRoute,
    required this.apgarOneMinute,
    required this.apgarFiveMinutes,
    required this.hospitalStayDays,
    required this.nicu,
    required this.mechanicalVentilation,
    required this.oxygenTherapy,
    required this.sepsis,
    required this.intraventricularHemorrhage,
    required this.periventricularLeukomalacia,
    required this.anonymizedObservations,
    required this.createdAt,
    required this.updatedAt,
    this.clinicalProfile,
    this.isSimulated,
  });

  final String id;
  final String anonymousCode;
  final String birthDate;
  final String registeredSex;
  final int gestationalAgeWeeks;
  final int gestationalAgeDays;
  final int birthWeightGrams;
  final String birthRoute;
  final int apgarOneMinute;
  final int? apgarFiveMinutes;
  final int? hospitalStayDays;
  final String? nicu;
  final String? mechanicalVentilation;
  final String? oxygenTherapy;
  final String? sepsis;
  final String? intraventricularHemorrhage;
  final String? periventricularLeukomalacia;
  final String? anonymizedObservations;
  final String createdAt;
  final String updatedAt;
  final ClinicalProfile? clinicalProfile;
  final bool? isSimulated;

  factory Patient.fromJson(Map<String, dynamic> json) {
    final profileRaw = json['clinicalProfile'];
    return Patient(
      id: json['id'] as String,
      anonymousCode: json['anonymousCode'] as String,
      birthDate: _dateOnly(json['birthDate']),
      registeredSex: json['registeredSex'] as String,
      gestationalAgeWeeks: (json['gestationalAgeWeeks'] as num).toInt(),
      gestationalAgeDays: (json['gestationalAgeDays'] as num).toInt(),
      birthWeightGrams: (json['birthWeightGrams'] as num).toInt(),
      birthRoute: json['birthRoute'] as String,
      apgarOneMinute: (json['apgarOneMinute'] as num).toInt(),
      apgarFiveMinutes: (json['apgarFiveMinutes'] as num?)?.toInt(),
      hospitalStayDays: (json['hospitalStayDays'] as num?)?.toInt(),
      nicu: json['nicu'] as String?,
      mechanicalVentilation: json['mechanicalVentilation'] as String?,
      oxygenTherapy: json['oxygenTherapy'] as String?,
      sepsis: json['sepsis'] as String?,
      intraventricularHemorrhage: json['intraventricularHemorrhage'] as String?,
      periventricularLeukomalacia: json['periventricularLeukomalacia'] as String?,
      anonymizedObservations: json['anonymizedObservations'] as String?,
      createdAt: json['createdAt']?.toString() ?? '',
      updatedAt: json['updatedAt']?.toString() ?? '',
      clinicalProfile: profileRaw is Map<String, dynamic>
          ? ClinicalProfile.fromJson(profileRaw)
          : profileRaw is Map
          ? ClinicalProfile.fromJson(Map<String, dynamic>.from(profileRaw))
          : null,
      isSimulated: json['isSimulated'] as bool?,
    );
  }
}

/// Cuerpo de creación. Los opcionales ausentes se omiten o van como null explícito
/// según el contrato del DTO (no se envían ceros inventados).
class CreatePatientRequest {
  CreatePatientRequest({
    required this.anonymousCode,
    required this.birthDate,
    required this.registeredSex,
    required this.gestationalAgeWeeks,
    required this.gestationalAgeDays,
    required this.birthWeightGrams,
    required this.birthRoute,
    required this.apgarOneMinute,
    this.apgarFiveMinutes,
    this.hospitalStayDays,
    this.nicu,
    this.mechanicalVentilation,
    this.oxygenTherapy,
    this.sepsis,
    this.intraventricularHemorrhage,
    this.periventricularLeukomalacia,
    this.anonymizedObservations,
    this.clinicalProfile,
  });

  final String anonymousCode;
  final String birthDate;
  final String registeredSex;
  final int gestationalAgeWeeks;
  final int gestationalAgeDays;
  final int birthWeightGrams;
  final String birthRoute;
  final int apgarOneMinute;
  final int? apgarFiveMinutes;
  final int? hospitalStayDays;
  final String? nicu;
  final String? mechanicalVentilation;
  final String? oxygenTherapy;
  final String? sepsis;
  final String? intraventricularHemorrhage;
  final String? periventricularLeukomalacia;
  final String? anonymizedObservations;
  final ClinicalProfile? clinicalProfile;

  Map<String, dynamic> toJson() {
    final map = <String, dynamic>{
      'anonymousCode': anonymousCode.trim(),
      'birthDate': birthDate,
      'registeredSex': registeredSex,
      'gestationalAgeWeeks': gestationalAgeWeeks,
      'gestationalAgeDays': gestationalAgeDays,
      'birthWeightGrams': birthWeightGrams,
      'birthRoute': birthRoute,
      'apgarOneMinute': apgarOneMinute,
      'apgarFiveMinutes': apgarFiveMinutes,
      'hospitalStayDays': hospitalStayDays,
      'nicu': nicu,
      'mechanicalVentilation': mechanicalVentilation,
      'oxygenTherapy': oxygenTherapy,
      'sepsis': sepsis,
      'intraventricularHemorrhage': intraventricularHemorrhage,
      'periventricularLeukomalacia': periventricularLeukomalacia,
      'anonymizedObservations': _emptyToNull(anonymizedObservations),
    };
    if (clinicalProfile != null) {
      map['clinicalProfile'] = clinicalProfile!.toJson();
    }
    return map;
  }
}

class PatientPage {
  PatientPage({
    required this.items,
    required this.total,
    required this.page,
    required this.pageSize,
    required this.totalPages,
  });

  final List<Patient> items;
  final int total;
  final int page;
  final int pageSize;
  final int totalPages;

  factory PatientPage.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'] as List<dynamic>? ?? const [];
    return PatientPage(
      items: rawItems
          .map((e) => Patient.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
      total: (json['total'] as num?)?.toInt() ?? 0,
      page: (json['page'] as num?)?.toInt() ?? 1,
      pageSize: (json['pageSize'] as num?)?.toInt() ?? 20,
      totalPages: (json['totalPages'] as num?)?.toInt() ?? 0,
    );
  }
}

class AgeBreakdown {
  AgeBreakdown({
    required this.days,
    required this.weeks,
    required this.remainingDays,
    required this.beforeTerm,
  });

  final int days;
  final int weeks;
  final int remainingDays;
  final bool beforeTerm;

  factory AgeBreakdown.fromJson(Map<String, dynamic> json) {
    return AgeBreakdown(
      days: (json['days'] as num).toInt(),
      weeks: (json['weeks'] as num).toInt(),
      remainingDays: (json['remainingDays'] as num).toInt(),
      beforeTerm: json['beforeTerm'] as bool? ?? false,
    );
  }
}

class ObservedMotorResult {
  ObservedMotorResult({
    required this.instrument,
    required this.domain,
    required this.result,
    this.instrumentEdition,
    this.unitOrScale,
  });

  final String instrument;
  final String? instrumentEdition;
  final String domain;
  final String result;
  final String? unitOrScale;

  factory ObservedMotorResult.fromJson(Map<String, dynamic> json) {
    return ObservedMotorResult(
      instrument: json['instrument'] as String? ?? '',
      instrumentEdition: json['instrumentEdition'] as String?,
      domain: json['domain'] as String? ?? '',
      result: json['result'] as String? ?? '',
      unitOrScale: json['unitOrScale'] as String?,
    );
  }
}

class MotorAssessment {
  MotorAssessment({
    required this.id,
    required this.assessmentDate,
    required this.motorObservations,
    required this.chronologicalAge,
    required this.correctedAge,
    this.observedResult,
    this.sourceReference,
    this.bayleyResult,
  });

  final String id;
  final String assessmentDate;
  final String motorObservations;
  final AgeBreakdown chronologicalAge;
  final AgeBreakdown correctedAge;
  final ObservedMotorResult? observedResult;
  final String? sourceReference;
  final Map<String, dynamic>? bayleyResult;

  factory MotorAssessment.fromJson(Map<String, dynamic> json) {
    final observed = json['observedResult'];
    return MotorAssessment(
      id: json['id'] as String,
      assessmentDate: _dateOnly(json['assessmentDate']),
      motorObservations: json['motorObservations'] as String? ?? '',
      chronologicalAge: AgeBreakdown.fromJson(
        Map<String, dynamic>.from(json['chronologicalAge'] as Map),
      ),
      correctedAge: AgeBreakdown.fromJson(
        Map<String, dynamic>.from(json['correctedAge'] as Map),
      ),
      observedResult: observed is Map
          ? ObservedMotorResult.fromJson(Map<String, dynamic>.from(observed))
          : null,
      sourceReference: json['sourceReference'] as String?,
      bayleyResult: json['bayleyResult'] is Map
          ? Map<String, dynamic>.from(json['bayleyResult'] as Map)
          : null,
    );
  }
}

class PatientHistoryEvent {
  PatientHistoryEvent({
    required this.id,
    required this.eventType,
    required this.occurredOn,
    required this.description,
    required this.createdAt,
  });

  final String id;
  final String eventType;
  final String occurredOn;
  final String? description;
  final String createdAt;

  factory PatientHistoryEvent.fromJson(Map<String, dynamic> json) {
    return PatientHistoryEvent(
      id: json['id'] as String,
      eventType: json['eventType'] as String? ?? '',
      occurredOn: _dateOnly(json['occurredOn']),
      description: json['description'] as String?,
      createdAt: json['createdAt']?.toString() ?? '',
    );
  }
}

class PatientDetail extends Patient {
  PatientDetail({
    required super.id,
    required super.anonymousCode,
    required super.birthDate,
    required super.registeredSex,
    required super.gestationalAgeWeeks,
    required super.gestationalAgeDays,
    required super.birthWeightGrams,
    required super.birthRoute,
    required super.apgarOneMinute,
    required super.apgarFiveMinutes,
    required super.hospitalStayDays,
    required super.nicu,
    required super.mechanicalVentilation,
    required super.oxygenTherapy,
    required super.sepsis,
    required super.intraventricularHemorrhage,
    required super.periventricularLeukomalacia,
    required super.anonymizedObservations,
    required super.createdAt,
    required super.updatedAt,
    super.clinicalProfile,
    super.isSimulated,
    required this.assessments,
    required this.history,
  });

  final List<MotorAssessment> assessments;
  final List<PatientHistoryEvent> history;

  factory PatientDetail.fromJson(Map<String, dynamic> json) {
    final base = Patient.fromJson(json);
    final assessmentsRaw = json['assessments'] as List<dynamic>? ?? const [];
    final historyRaw = json['history'] as List<dynamic>? ?? const [];
    return PatientDetail(
      id: base.id,
      anonymousCode: base.anonymousCode,
      birthDate: base.birthDate,
      registeredSex: base.registeredSex,
      gestationalAgeWeeks: base.gestationalAgeWeeks,
      gestationalAgeDays: base.gestationalAgeDays,
      birthWeightGrams: base.birthWeightGrams,
      birthRoute: base.birthRoute,
      apgarOneMinute: base.apgarOneMinute,
      apgarFiveMinutes: base.apgarFiveMinutes,
      hospitalStayDays: base.hospitalStayDays,
      nicu: base.nicu,
      mechanicalVentilation: base.mechanicalVentilation,
      oxygenTherapy: base.oxygenTherapy,
      sepsis: base.sepsis,
      intraventricularHemorrhage: base.intraventricularHemorrhage,
      periventricularLeukomalacia: base.periventricularLeukomalacia,
      anonymizedObservations: base.anonymizedObservations,
      createdAt: base.createdAt,
      updatedAt: base.updatedAt,
      clinicalProfile: base.clinicalProfile,
      isSimulated: base.isSimulated,
      assessments: assessmentsRaw
          .map((e) => MotorAssessment.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
      history: historyRaw
          .map((e) => PatientHistoryEvent.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList(),
    );
  }
}

/// Instantánea al alta (`GET /patients/:id/discharge-snapshot`). Puede ser null.
class DischargeSnapshot {
  DischargeSnapshot({
    required this.id,
    required this.cohort,
    required this.predictionAt,
    required this.featuresAvailableAt,
    required this.isSimulated,
    this.features,
    this.provenance,
  });

  final String id;
  final String cohort;
  final String predictionAt;
  final String featuresAvailableAt;
  final bool isSimulated;
  final Map<String, dynamic>? features;
  final Map<String, dynamic>? provenance;

  factory DischargeSnapshot.fromJson(Map<String, dynamic> json) {
    return DischargeSnapshot(
      id: (json['id'] ?? json['snapshot_id'] ?? '').toString(),
      cohort: (json['cohort'] ?? '').toString(),
      predictionAt: (json['prediction_at'] ?? json['predictionAt'] ?? '').toString(),
      featuresAvailableAt: (json['features_available_at'] ?? json['featuresAvailableAt'] ?? '')
          .toString(),
      isSimulated: json['is_simulated'] as bool? ?? json['isSimulated'] as bool? ?? false,
      features: json['features'] is Map
          ? Map<String, dynamic>.from(json['features'] as Map)
          : null,
      provenance: json['provenance'] is Map
          ? Map<String, dynamic>.from(json['provenance'] as Map)
          : null,
    );
  }
}

/// Conserva YYYY-MM-DD sin desplazar por zona horaria.
String _dateOnly(Object? value) {
  if (value == null) return '';
  final text = value.toString();
  if (text.length >= 10 && RegExp(r'^\d{4}-\d{2}-\d{2}').hasMatch(text)) {
    return text.substring(0, 10);
  }
  return text;
}

/// Edad gestacional decimal solo cuando un contrato lo exige (semanas + días/7).
double gestationalAgeAsDecimalWeeks(int weeks, int days) => weeks + (days / 7);
