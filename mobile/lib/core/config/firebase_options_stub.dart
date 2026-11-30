import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

/// Opciones Firebase opcionales vía `--dart-define`.
/// Si están vacías, [CloudActivityService] usa `lib/firebase_options.dart`
/// generado por `flutterfire configure`.
///
/// Ejemplo:
/// ```
/// flutter run --dart-define=FIREBASE_API_KEY=... --dart-define=FIREBASE_APP_ID=... ...
/// ```
class FirebaseOptionsStub {
  static const apiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const appId = String.fromEnvironment('FIREBASE_APP_ID');
  static const messagingSenderId = String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID');
  static const projectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
  static const storageBucket = String.fromEnvironment('FIREBASE_STORAGE_BUCKET');

  static bool get isConfigured =>
      apiKey.isNotEmpty && appId.isNotEmpty && messagingSenderId.isNotEmpty && projectId.isNotEmpty;

  static FirebaseOptions get currentPlatform {
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      default:
        return android;
    }
  }

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: apiKey,
    appId: appId,
    messagingSenderId: messagingSenderId,
    projectId: projectId,
    storageBucket: storageBucket,
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: apiKey,
    appId: appId,
    messagingSenderId: messagingSenderId,
    projectId: projectId,
    storageBucket: storageBucket,
    iosBundleId: 'mx.tesis.neurotemprano.neurotempranoMobile',
  );
}
