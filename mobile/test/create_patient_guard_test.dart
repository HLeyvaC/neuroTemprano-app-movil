import 'package:flutter_test/flutter_test.dart';

/// Replica la guarda de la pantalla de registro: un solo envío en vuelo.
class CreateSubmitGuard {
  bool saving = false;
  int submissions = 0;

  Future<void> submit(Future<void> Function() action) async {
    if (saving) return;
    saving = true;
    try {
      submissions += 1;
      await action();
    } finally {
      saving = false;
    }
  }
}

void main() {
  test('blocks overlapping create submissions', () async {
    final guard = CreateSubmitGuard();
    var started = 0;
    Future<void> slow() async {
      started += 1;
      await Future<void>.delayed(const Duration(milliseconds: 40));
    }

    final first = guard.submit(slow);
    final second = guard.submit(slow);
    await Future.wait([first, second]);
    expect(started, 1);
    expect(guard.submissions, 1);
  });
}
