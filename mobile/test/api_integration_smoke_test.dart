import 'dart:io';

import 'package:dio/dio.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/features/patients/patient_models.dart';

/// Integración real contra NestJS local. Activar con:
/// `$env:RUN_API_INTEGRATION='1'; flutter test test/api_integration_smoke_test.dart`
void main() {
  final enabled = Platform.environment['RUN_API_INTEGRATION'] == '1';
  final baseUrl = Platform.environment['API_BASE_URL'] ?? 'http://127.0.0.1:3000/api';

  test('login, create, list, detail and logout against live API', () async {
    if (!enabled) {
      // ignore: avoid_print
      print('Omitido: define RUN_API_INTEGRATION=1 con la API en marcha.');
      return;
    }

    final dio = Dio(
      BaseOptions(
        baseUrl: baseUrl,
        headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
        validateStatus: (s) => s != null && s < 500,
      ),
    );
    final jar = CookieJar();
    dio.interceptors.add(CookieManager(jar));

    final login = await dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: {
        'email': 'doctor@neurotemprano.demo',
        'password': 'DoctorDemo123!',
      },
    );
    expect(login.statusCode, 200);
    final csrf = login.data!['csrfToken'] as String;
    expect(csrf, isNotEmpty);

    final code =
        'NT-FLUTTER-${DateTime.now().toUtc().millisecondsSinceEpoch}';
    final request = CreatePatientRequest(
      anonymousCode: code,
      birthDate: '2025-02-14',
      registeredSex: 'female',
      gestationalAgeWeeks: 30,
      gestationalAgeDays: 4,
      birthWeightGrams: 1450,
      birthRoute: 'cesarean',
      apgarOneMinute: 7,
      apgarFiveMinutes: null,
      hospitalStayDays: 34,
      oxygenTherapy: 'no',
      clinicalProfile: ClinicalProfile(
        dataOrigin: 'demo',
        neonatalDischargeDate: '2025-03-20',
        oxygenDurationDays: 0,
        oxygenDurationUnit: 'days',
      ),
    );

    final created = await dio.post<Map<String, dynamic>>(
      '/patients',
      data: request.toJson(),
      options: Options(headers: {'X-CSRF-Token': csrf}),
    );
    expect(created.statusCode, 201);
    final patient = Patient.fromJson(created.data!);
    expect(patient.anonymousCode, code);
    expect(patient.apgarFiveMinutes, isNull);
    expect(patient.gestationalAgeDays, 4);

    final listed = await dio.get<Map<String, dynamic>>(
      '/patients',
      queryParameters: {'page': 1, 'pageSize': 20, 'search': code},
    );
    expect(listed.statusCode, 200);
    final page = PatientPage.fromJson(listed.data!);
    expect(page.items.any((p) => p.id == patient.id), isTrue);

    final detailRes = await dio.get<Map<String, dynamic>>('/patients/${patient.id}');
    expect(detailRes.statusCode, 200);
    final detail = PatientDetail.fromJson(detailRes.data!);
    expect(detail.birthWeightGrams, 1450);
    expect(detail.assessments, isEmpty);

    final logout = await dio.post<Map<String, dynamic>>(
      '/auth/logout',
      data: {},
      options: Options(headers: {'X-CSRF-Token': csrf}),
    );
    expect(logout.statusCode, 200);

    final blocked = await dio.get<dynamic>('/patients');
    expect(blocked.statusCode, 401);
  }, timeout: const Timeout(Duration(seconds: 30)));
}
