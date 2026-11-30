import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/features/patients/patient_form_validators.dart';

void main() {
  group('PatientFormValidators', () {
    test('accepts valid anonymous codes', () {
      expect(PatientFormValidators.anonymousCode('NT-0043'), isNull);
      expect(PatientFormValidators.anonymousCode('ab'), isNull);
    });

    test('rejects invalid codes', () {
      expect(PatientFormValidators.anonymousCode(''), isNotNull);
      expect(PatientFormValidators.anonymousCode('a'), isNotNull);
      expect(PatientFormValidators.anonymousCode('code with space'), isNotNull);
    });

    test('validates calendar birth dates', () {
      expect(PatientFormValidators.birthDate('2025-02-14'), isNull);
      expect(PatientFormValidators.birthDate('2025-02-30'), isNotNull);
      expect(PatientFormValidators.birthDate('14/02/2025'), isNotNull);
    });

    test('gestational bounds match API premature rule', () {
      expect(PatientFormValidators.gestationalWeeks('21'), isNotNull);
      expect(PatientFormValidators.gestationalWeeks('22'), isNull);
      expect(PatientFormValidators.gestationalWeeks('36'), isNull);
      expect(PatientFormValidators.gestationalWeeks('37'), isNotNull);
      expect(PatientFormValidators.gestationalDays('0'), isNull);
      expect(PatientFormValidators.gestationalDays('6'), isNull);
      expect(PatientFormValidators.gestationalDays('7'), isNotNull);
      expect(PatientFormValidators.gestationalDays(''), isNotNull);
    });

    test('empty optional numeric stays null, zero is kept by parser only when typed', () {
      expect(PatientFormValidators.parseOptionalInt(''), isNull);
      expect(PatientFormValidators.parseOptionalInt(null), isNull);
      expect(PatientFormValidators.parseOptionalInt('0'), 0);
      expect(PatientFormValidators.parseOptionalInt('08'), 8);
      expect(PatientFormValidators.apgarOptional(''), isNull);
      expect(PatientFormValidators.apgarOptional('0'), isNull);
    });

    test('discharge cannot precede birth', () {
      expect(
        PatientFormValidators.dischargeVsBirth(
          discharge: '2025-03-20',
          birth: '2025-02-14',
        ),
        isNull,
      );
      expect(
        PatientFormValidators.dischargeVsBirth(
          discharge: '2025-02-01',
          birth: '2025-02-14',
        ),
        isNotNull,
      );
    });

    test('oxygen days match web numeric min/max (decimals allowed)', () {
      expect(PatientFormValidators.oxygenDays(''), isNull);
      expect(PatientFormValidators.oxygenDays('0'), isNull);
      expect(PatientFormValidators.oxygenDays('1.5'), isNull);
      expect(PatientFormValidators.oxygenDays('365'), isNull);
      expect(PatientFormValidators.oxygenDays('366'), isNotNull);
      expect(PatientFormValidators.oxygenDays('-1'), isNotNull);
    });
  });
}
