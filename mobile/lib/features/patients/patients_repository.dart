import '../../core/network/api_client.dart';
import 'patient_models.dart';

abstract class PatientsRepository {
  Future<PatientPage> list({required int page, int pageSize = 20, String search = ''});
  Future<Patient> create(CreatePatientRequest request);
  Future<PatientDetail> detail(String id);
  Future<DischargeSnapshot?> dischargeSnapshot(String id);
}

class ApiPatientsRepository implements PatientsRepository {
  ApiPatientsRepository({required ApiClient api}) : _api = api;

  final ApiClient _api;

  @override
  Future<PatientPage> list({required int page, int pageSize = 20, String search = ''}) {
    final query = <String, dynamic>{'page': page, 'pageSize': pageSize};
    final trimmed = search.trim();
    if (trimmed.isNotEmpty) query['search'] = trimmed;
    return _api.getJson(
      '/patients',
      query: query,
      parse: (data) => PatientPage.fromJson(Map<String, dynamic>.from(data as Map)),
    );
  }

  @override
  Future<Patient> create(CreatePatientRequest request) {
    return _api.postJson(
      '/patients',
      body: request.toJson(),
      parse: (data) => Patient.fromJson(Map<String, dynamic>.from(data as Map)),
    );
  }

  @override
  Future<PatientDetail> detail(String id) {
    return _api.getJson(
      '/patients/$id',
      parse: (data) => PatientDetail.fromJson(Map<String, dynamic>.from(data as Map)),
    );
  }

  @override
  Future<DischargeSnapshot?> dischargeSnapshot(String id) {
    return _api.getJson(
      '/patients/$id/discharge-snapshot',
      parse: (data) {
        if (data == null || data is! Map) return null;
        return DischargeSnapshot.fromJson(Map<String, dynamic>.from(data));
      },
    );
  }
}
