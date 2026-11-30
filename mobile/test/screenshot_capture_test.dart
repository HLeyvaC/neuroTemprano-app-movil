import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neurotemprano_mobile/core/auth/auth_controller.dart';
import 'package:neurotemprano_mobile/core/auth/auth_models.dart';
import 'package:neurotemprano_mobile/core/auth/auth_repository.dart';
import 'package:neurotemprano_mobile/core/cloud/cloud_activity_service.dart';
import 'package:neurotemprano_mobile/core/storage/local_prefs.dart';
import 'package:neurotemprano_mobile/core/theme/app_theme.dart';
import 'package:neurotemprano_mobile/features/about/about_screen.dart';
import 'package:neurotemprano_mobile/features/login/login_screen.dart';
import 'package:neurotemprano_mobile/features/patients/patient_detail_screen.dart';
import 'package:neurotemprano_mobile/features/patients/patient_form_screen.dart';
import 'package:neurotemprano_mobile/features/patients/patient_models.dart';
import 'package:neurotemprano_mobile/features/patients/patients_list_screen.dart';
import 'package:neurotemprano_mobile/features/patients/patients_repository.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _FakeAuthRepository implements AuthRepository {
  AuthUser? user = const AuthUser(
    id: 'u1',
    email: 'doctor@neurotemprano.demo',
    displayName: 'Doctor Demo',
    role: 'doctor',
  );

  @override
  Future<AuthUser?> cachedUser() async => user;

  @override
  Future<AuthUser> login(String email, String password) async => user!;

  @override
  Future<void> logout() async => user = null;

  @override
  Future<AuthUser?> restoreSession() async => user;
}

class _FakePatientsRepository implements PatientsRepository {
  @override
  Future<Patient> create(CreatePatientRequest request) async {
    throw UnimplementedError();
  }

  @override
  Future<PatientDetail> detail(String id) {
    return Future<PatientDetail>.value(PatientDetail(
      id: id,
      anonymousCode: 'NT-MOB-20261125',
      birthDate: '2025-02-14',
      registeredSex: 'female',
      gestationalAgeWeeks: 30,
      gestationalAgeDays: 4,
      birthWeightGrams: 1450,
      birthRoute: 'cesarean',
      apgarOneMinute: 7,
      apgarFiveMinutes: null,
      hospitalStayDays: 34,
      nicu: 'yes',
      mechanicalVentilation: 'no',
      oxygenTherapy: 'no',
      sepsis: null,
      intraventricularHemorrhage: null,
      periventricularLeukomalacia: null,
      anonymizedObservations: 'Expediente ficticio de demostración.',
      createdAt: '2025-03-01T12:00:00.000Z',
      updatedAt: '2025-03-01T12:00:00.000Z',
      isSimulated: true,
      clinicalProfile: ClinicalProfile(
        dataOrigin: 'demo',
        neonatalDischargeDate: '2025-03-20',
        oxygenDurationDays: 0,
        oxygenDurationUnit: 'days',
      ),
      assessments: [
        MotorAssessment(
          id: 'a1',
          assessmentDate: '2025-06-20',
          motorObservations: 'Seguimiento motor documentado (dato ficticio).',
          chronologicalAge: AgeBreakdown(
            days: 126,
            weeks: 18,
            remainingDays: 0,
            beforeTerm: false,
          ),
          correctedAge: AgeBreakdown(
            days: 98,
            weeks: 14,
            remainingDays: 0,
            beforeTerm: false,
          ),
          observedResult: ObservedMotorResult(
            instrument: 'Observación clínica',
            domain: 'motricidad_gruesa',
            result: 'alterado',
          ),
        ),
      ],
      history: [
        PatientHistoryEvent(
          id: 'h1',
          eventType: 'patient.created',
          occurredOn: '2025-02-14',
          description: 'Registro de paciente creado.',
          createdAt: '2025-03-01T12:00:00.000Z',
        ),
      ],
    ));
  }

  @override
  Future<DischargeSnapshot?> dischargeSnapshot(String id) =>
      Future<DischargeSnapshot?>.value(null);

  @override
  Future<PatientPage> list({required int page, int pageSize = 20, String search = ''}) {
    final items = [
      Patient(
        id: '11111111-1111-1111-1111-111111111111',
        anonymousCode: 'NT-MOB-20261125',
        birthDate: '2025-02-14',
        registeredSex: 'female',
        gestationalAgeWeeks: 30,
        gestationalAgeDays: 4,
        birthWeightGrams: 1450,
        birthRoute: 'cesarean',
        apgarOneMinute: 7,
        apgarFiveMinutes: null,
        hospitalStayDays: 34,
        nicu: 'yes',
        mechanicalVentilation: null,
        oxygenTherapy: 'no',
        sepsis: null,
        intraventricularHemorrhage: null,
        periventricularLeukomalacia: null,
        anonymizedObservations: null,
        createdAt: '2025-03-01T12:00:00.000Z',
        updatedAt: '2025-03-01T12:00:00.000Z',
        isSimulated: true,
      ),
      Patient(
        id: '22222222-2222-2222-2222-222222222222',
        anonymousCode: 'NT-0043',
        birthDate: '2025-01-10',
        registeredSex: 'male',
        gestationalAgeWeeks: 28,
        gestationalAgeDays: 2,
        birthWeightGrams: 1100,
        birthRoute: 'vaginal',
        apgarOneMinute: 6,
        apgarFiveMinutes: 8,
        hospitalStayDays: 40,
        nicu: 'yes',
        mechanicalVentilation: 'yes',
        oxygenTherapy: 'yes',
        sepsis: null,
        intraventricularHemorrhage: null,
        periventricularLeukomalacia: null,
        anonymizedObservations: null,
        createdAt: '2025-02-01T12:00:00.000Z',
        updatedAt: '2025-02-01T12:00:00.000Z',
        isSimulated: true,
      ),
    ].where((p) => search.isEmpty || p.anonymousCode.contains(search)).toList();
    return Future<PatientPage>.value(
      PatientPage(
        items: items,
        total: items.length,
        page: page,
        pageSize: pageSize,
        totalPages: 1,
      ),
    );
  }
}

final _captureKey = GlobalKey();

Future<void> _savePng(String fileName) async {
  final boundary = _captureKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  final image = await boundary.toImage(pixelRatio: 2.5);
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  final outDir = Directory(
    '${Directory.current.path}${Platform.pathSeparator}..${Platform.pathSeparator}docs'
    '${Platform.pathSeparator}capturas-app-movil${Platform.pathSeparator}manual',
  );
  await outDir.create(recursive: true);
  final file = File('${outDir.path}${Platform.pathSeparator}$fileName');
  await file.writeAsBytes(bytes!.buffer.asUint8List());
}

Widget _wrap(Widget child, {required AuthController auth, required LocalPrefs prefs}) {
  return RepaintBoundary(
    key: _captureKey,
    child: MultiProvider(
      providers: [
        Provider.value(value: prefs),
        Provider<PatientsRepository>.value(value: _FakePatientsRepository()),
        ChangeNotifierProvider.value(value: CloudActivityService()),
        ChangeNotifierProvider.value(value: auth),
      ],
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        locale: const Locale('es'),
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        supportedLocales: const [Locale('es')],
        home: child,
      ),
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late LocalPrefs prefs;
  late AuthController auth;

  setUp(() async {
    SharedPreferences.setMockInitialValues({
      'nt_last_email': 'doctor@neurotemprano.demo',
    });
    prefs = await LocalPrefs.create();
    auth = AuthController(repository: _FakeAuthRepository());
    await auth.bootstrap();
  });

  Future<void> pumpPhone(WidgetTester tester, Widget child) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    tester.view.physicalSize = const Size(975, 2110);
    tester.view.devicePixelRatio = 2.5;
    addTearDown(() async {
      await tester.binding.setSurfaceSize(null);
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
    await tester.pumpWidget(
      SizedBox(width: 390, height: 844, child: _wrap(child, auth: auth, prefs: prefs)),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pump(const Duration(milliseconds: 500));
  }

  Future<void> capture(WidgetTester tester, String name) async {
    await tester.runAsync(() async {
      await _savePng(name);
    });
  }

  testWidgets('captura login', (tester) async {
    auth.handleUnauthorized();
    await pumpPhone(tester, const LoginScreen());
    await capture(tester, '01_login.png');
  });

  testWidgets('captura acerca de', (tester) async {
    await pumpPhone(tester, const AboutScreen());
    await capture(tester, '02_acerca_de.png');
  });

  testWidgets('captura listado', (tester) async {
    await pumpPhone(
      tester,
      PatientsListScreen(
        onOpenDetail: (_) {},
        onRegister: () {},
        onAbout: () {},
      ),
    );
    await capture(tester, '03_listado.png');
  });

  testWidgets('captura formulario', (tester) async {
    await pumpPhone(
      tester,
      PatientFormScreen(onCreated: (_) {}),
    );
    await capture(tester, '04_formulario_paso1.png');
  });

  testWidgets('captura detalle', (tester) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    tester.view.physicalSize = const Size(975, 2110);
    tester.view.devicePixelRatio = 2.5;
    await tester.pumpWidget(
      SizedBox(
        width: 390,
        height: 844,
        child: _wrap(
          const PatientDetailScreen(patientId: '11111111-1111-1111-1111-111111111111'),
          auth: auth,
          prefs: prefs,
        ),
      ),
    );
    await tester.pump(); // primer frame
    await tester.pump(); // post-frame → _load()
    await tester.pump(); // Future del fake completa → setState
    await tester.pump();
    await capture(tester, '05_detalle.png');
    await tester.binding.setSurfaceSize(null);
    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });
}
