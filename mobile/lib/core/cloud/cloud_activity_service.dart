import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

import '../../firebase_options.dart';
import '../config/firebase_options_stub.dart';

class CloudActivityService extends ChangeNotifier {
  bool _ready = false;
  String? _lastError;

  bool get isAvailable => _ready;
  String? get lastError => _lastError;

  Future<void> initialize() async {
    try {
      if (Firebase.apps.isEmpty) {
        final options = FirebaseOptionsStub.isConfigured
            ? FirebaseOptionsStub.currentPlatform
            : DefaultFirebaseOptions.currentPlatform;
        await Firebase.initializeApp(options: options);
      }
      _ready = true;
      _lastError = null;
    } catch (e) {
      _ready = false;
      _lastError = e.toString();
      debugPrint('CloudActivityService: no se pudo iniciar Firebase.');
    }
    notifyListeners();
  }

  Future<void> logEvent({
    required String event,
    required String screen,
    String? actorRole,
  }) async {
    if (!_ready) return;
    try {
      await FirebaseFirestore.instance.collection('demo_activity').add({
        'event': event,
        'screen': screen,
        'actorRole': actorRole,
        'app': 'neurotemprano_mobile',
        'createdAt': FieldValue.serverTimestamp(),
        'clientAt': DateTime.now().toIso8601String(),
      });
    } catch (e) {
      _lastError = e.toString();
      debugPrint('CloudActivityService.logEvent falló.');
      notifyListeners();
    }
  }
}
