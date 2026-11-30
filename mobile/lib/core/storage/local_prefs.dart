import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

/// Persistencia local (SharedPreferences): borrador, correo recordado y metadatos de UI.
/// No almacena contraseñas ni expedientes clínicos completos.
class LocalPrefs {
  LocalPrefs(this._prefs);

  final SharedPreferences _prefs;

  static const _emailKey = 'nt_last_email';
  static const _draftKey = 'nt_patient_draft_json';
  static const _draftTimeKey = 'nt_patient_draft_local_time';
  static const _lastOpenKey = 'nt_last_open_iso';
  static const _searchKey = 'nt_last_search';

  static Future<LocalPrefs> create() async {
    final prefs = await SharedPreferences.getInstance();
    return LocalPrefs(prefs);
  }

  String? get rememberedEmail => _prefs.getString(_emailKey);

  Future<void> setRememberedEmail(String? email) async {
    if (email == null || email.trim().isEmpty) {
      await _prefs.remove(_emailKey);
    } else {
      await _prefs.setString(_emailKey, email.trim());
    }
  }

  Map<String, dynamic>? get patientDraft {
    final raw = _prefs.getString(_draftKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      return Map<String, dynamic>.from(jsonDecode(raw) as Map);
    } catch (_) {
      return null;
    }
  }

  Future<void> savePatientDraft(Map<String, dynamic> draft) async {
    await _prefs.setString(_draftKey, jsonEncode(draft));
  }

  Future<void> clearPatientDraft() async {
    await _prefs.remove(_draftKey);
    await _prefs.remove(_draftTimeKey);
  }

  /// Hora local de captura del borrador (solo dispositivo).
  String? get draftLocalTime => _prefs.getString(_draftTimeKey);

  Future<void> setDraftLocalTime(String? hhmm) async {
    if (hhmm == null || hhmm.isEmpty) {
      await _prefs.remove(_draftTimeKey);
    } else {
      await _prefs.setString(_draftTimeKey, hhmm);
    }
  }

  Future<void> markAppOpened() async {
    await _prefs.setString(_lastOpenKey, DateTime.now().toIso8601String());
  }

  String? get lastOpenIso => _prefs.getString(_lastOpenKey);

  String get lastSearch => _prefs.getString(_searchKey) ?? '';

  Future<void> setLastSearch(String value) async {
    await _prefs.setString(_searchKey, value);
  }
}
