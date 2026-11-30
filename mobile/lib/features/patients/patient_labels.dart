const sexLabels = {
  'female': 'Femenino',
  'male': 'Masculino',
  'intersex': 'Intersexual',
  'unknown': 'Sin dato',
};

const birthRouteLabels = {
  'vaginal': 'Vaginal',
  'cesarean': 'Cesárea',
  'unknown': 'Sin dato',
};

const triStateLabels = {
  'yes': 'Sí',
  'no': 'No',
  'unknown': 'Sin dato',
};

const clinicalFlagLabels = {
  'maternalDiabetes': 'Diabetes materna',
  'preeclampsia': 'Preeclampsia',
  'maternalHypothyroidism': 'Hipotiroidismo materno',
  'prematureRuptureOfMembranes': 'Ruptura prematura de membranas',
  'intrauterineGrowthRestriction': 'Restricción del crecimiento intrauterino',
  'pregnancyComplication': 'Complicación del embarazo documentada',
  'maternalMedicationExposure': 'Uso de medicamentos durante el embarazo',
  'pneumothorax': 'Neumotórax',
  'necrotizingEnterocolitis': 'Enterocolitis necrosante',
  'patentDuctusArteriosus': 'Conducto arterioso persistente',
  'jaundice': 'Ictericia',
  'meningitis': 'Meningitis',
  'seizures': 'Convulsiones',
  'bronchopulmonaryDysplasia': 'Displasia broncopulmonar',
  'resuscitationAtBirth': 'Reanimación al nacimiento',
  'surfactant': 'Administración de surfactante',
  'nonInvasiveVentilation': 'Ventilación no invasiva',
  'congenitalAnomaly': 'Anomalía congénita',
  'cultureNegativeSepsis': 'Sepsis con cultivo negativo',
};

String displayValue(Object? value, {String suffix = ''}) {
  if (value == null) return 'Sin dato';
  return '$value$suffix';
}

String triStateLabel(String? value) {
  if (value == null) return 'Sin dato';
  return triStateLabels[value] ?? value;
}

String formatCalendarDate(String ymd) {
  final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(ymd);
  if (match == null) return ymd.isEmpty ? 'Sin dato' : ymd;
  return '${match.group(3)}/${match.group(2)}/${match.group(1)}';
}

String formatAgeBreakdown({
  required int weeks,
  required int remainingDays,
  required bool beforeTerm,
}) {
  final prefix = beforeTerm ? 'antes del término · ' : '';
  return '$prefix$weeks semanas y $remainingDays días';
}
