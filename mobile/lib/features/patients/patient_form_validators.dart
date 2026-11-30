/// Validaciones de cliente tomadas del formulario web (`patient-form.ts`) y del DTO NestJS.
class PatientFormValidators {
  static final codePattern = RegExp(r'^[A-Za-z0-9-]{2,40}$');
  static final datePattern = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$');
  static final referencePattern = RegExp(r'^[A-Za-z0-9_-]{2,80}$');

  static String? anonymousCode(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'El código anónimo es obligatorio.';
    if (!codePattern.hasMatch(v)) {
      return 'Usa 2–40 letras, números o guiones.';
    }
    return null;
  }

  static String? birthDate(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'La fecha de nacimiento es obligatoria.';
    final match = datePattern.firstMatch(v);
    if (match == null) return 'Usa el formato AAAA-MM-DD.';
    final year = int.parse(match.group(1)!);
    final month = int.parse(match.group(2)!);
    final day = int.parse(match.group(3)!);
    final date = DateTime.utc(year, month, day);
    if (date.year != year || date.month != month || date.day != day) {
      return 'La fecha no es válida.';
    }
    final now = DateTime.now();
    final today = DateTime.utc(now.year, now.month, now.day);
    if (date.isAfter(today)) return 'La fecha no puede ser futura.';
    return null;
  }

  static String? gestationalWeeks(String? value) {
    final n = _parseInt(value);
    if (n == null) return 'Indica las semanas (22–36).';
    if (n < 22 || n > 36) return 'Debe estar entre 22 y 36 semanas.';
    return null;
  }

  static String? gestationalDays(String? value) {
    final n = _parseInt(value);
    if (n == null) return 'Indica los días adicionales (0–6). Escribe 0 si corresponde.';
    if (n < 0 || n > 6) return 'Los días deben estar entre 0 y 6.';
    return null;
  }

  static String? birthWeight(String? value) {
    final n = _parseInt(value);
    if (n == null) return 'El peso al nacer es obligatorio.';
    if (n < 1) return 'El peso debe ser mayor que 0.';
    return null;
  }

  static String? apgarRequired(String? value) {
    final n = _parseInt(value);
    if (n == null) return 'El Apgar al minuto es obligatorio.';
    if (n < 0 || n > 10) return 'Debe estar entre 0 y 10.';
    return null;
  }

  static String? apgarOptional(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final n = _parseInt(value);
    if (n == null) return 'Usa un entero o déjalo vacío.';
    if (n < 0 || n > 10) return 'Debe estar entre 0 y 10.';
    return null;
  }

  static String? hospitalStay(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final n = _parseInt(value);
    if (n == null) return 'Usa un entero o déjalo vacío.';
    if (n < 0 || n > 365) return 'Debe estar entre 0 y 365.';
    return null;
  }

  /// Alineado con web: `oxygenDurationDays` usa min/max numérico (permite decimales).
  static String? oxygenDays(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final n = double.tryParse(value.trim().replaceAll(',', '.'));
    if (n == null) return 'Usa un número entre 0 y 365, o déjalo vacío.';
    if (n < 0 || n > 365) return 'Debe estar entre 0 y 365.';
    return null;
  }

  static String? headCircumference(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final n = double.tryParse(value.trim().replaceAll(',', '.'));
    if (n == null) return 'Usa un número positivo o déjalo vacío.';
    if (n < 0.01) return 'Debe ser mayor o igual a 0.01.';
    return null;
  }

  static String? optionalReference(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    if (!referencePattern.hasMatch(value.trim())) {
      return '2–80 caracteres: letras, números, _ o -.';
    }
    return null;
  }

  static String? dischargeVsBirth({required String? discharge, required String birth}) {
    if (discharge == null || discharge.trim().isEmpty) return null;
    final dateError = birthDate(discharge);
    if (dateError != null) return dateError;
    if (discharge.compareTo(birth) < 0) {
      return 'La fecha de alta no puede ser anterior al nacimiento.';
    }
    return null;
  }

  /// Parseo estricto: vacío o no entero → null (no convierte faltante en 0).
  static int? parseOptionalInt(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    return _parseInt(value);
  }

  static double? parseOptionalDouble(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    return double.tryParse(value.trim().replaceAll(',', '.'));
  }

  static int? _parseInt(String? value) {
    if (value == null) return null;
    final trimmed = value.trim();
    if (trimmed.isEmpty || !RegExp(r'^\d+$').hasMatch(trimmed)) return null;
    return int.tryParse(trimmed);
  }
}
