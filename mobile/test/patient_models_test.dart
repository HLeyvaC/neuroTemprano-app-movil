import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/features/patients/patient_models.dart';

void main() {
  group('CreatePatientRequest serialization', () {
    test('preserves null optional fields and does not invent zeros', () {
      final json = CreatePatientRequest(
        anonymousCode: 'NT-MOBILE-001',
        birthDate: '2025-02-14',
        registeredSex: 'female',
        gestationalAgeWeeks: 30,
        gestationalAgeDays: 4,
        birthWeightGrams: 1450,
        birthRoute: 'cesarean',
        apgarOneMinute: 7,
        apgarFiveMinutes: null,
        hospitalStayDays: 0,
        oxygenTherapy: null,
        clinicalProfile: ClinicalProfile(
          dataOrigin: 'demo',
          neonatalDischargeDate: '2025-03-20',
          oxygenDurationDays: 0,
          oxygenDurationUnit: 'days',
        ),
      ).toJson();

      expect(json['apgarFiveMinutes'], isNull);
      expect(json['hospitalStayDays'], 0);
      expect(json['oxygenTherapy'], isNull);
      expect(json['gestationalAgeWeeks'], 30);
      expect(json['gestationalAgeDays'], 4);
      final profile = json['clinicalProfile'] as Map<String, dynamic>;
      expect(profile['oxygenDurationDays'], 0);
      expect(profile['neonatalDischargeDate'], '2025-03-20');
    });

    test('omits empty optional text as null', () {
      final json = CreatePatientRequest(
        anonymousCode: 'NT-X',
        birthDate: '2025-01-01',
        registeredSex: 'unknown',
        gestationalAgeWeeks: 28,
        gestationalAgeDays: 0,
        birthWeightGrams: 1200,
        birthRoute: 'unknown',
        apgarOneMinute: 5,
        anonymizedObservations: '   ',
      ).toJson();
      expect(json['anonymizedObservations'], isNull);
    });
  });

  group('Patient parsing', () {
    test('keeps calendar dates as YYYY-MM-DD without timezone shift', () {
      final patient = Patient.fromJson({
        'id': '11111111-1111-1111-1111-111111111111',
        'anonymousCode': 'NT-0043',
        'birthDate': '2025-02-14T00:00:00.000Z',
        'registeredSex': 'female',
        'gestationalAgeWeeks': 30,
        'gestationalAgeDays': 4,
        'birthWeightGrams': 1450,
        'birthRoute': 'cesarean',
        'apgarOneMinute': 7,
        'apgarFiveMinutes': null,
        'hospitalStayDays': null,
        'nicu': null,
        'mechanicalVentilation': null,
        'oxygenTherapy': null,
        'sepsis': null,
        'intraventricularHemorrhage': null,
        'periventricularLeukomalacia': null,
        'anonymizedObservations': null,
        'createdAt': '2025-03-01T12:00:00.000Z',
        'updatedAt': '2025-03-01T12:00:00.000Z',
      });
      expect(patient.birthDate, '2025-02-14');
      expect(patient.apgarFiveMinutes, isNull);
      expect(patient.hospitalStayDays, isNull);
    });
  });

  test('gestational decimal uses days/7 not tenths', () {
    expect(gestationalAgeAsDecimalWeeks(30, 4), closeTo(30 + 4 / 7, 1e-9));
    expect(gestationalAgeAsDecimalWeeks(30, 4), isNot(30.4));
  });
}
