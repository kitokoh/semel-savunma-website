import 'dart:async';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart' show StockHome;
import 'package:semel_stock/stock_api.dart';

class TestApi extends StockApi {
  static const receipt = '798d566a-c294-4acf-8f0e-9768ab098327';
  final sent = <String>[];
  final applied = <String>{};
  final started = Completer<void>();
  Completer<void>? pause;
  Object? movementId = receipt;
  String? failAt;
  bool offline = true;
  bool reject = false;
  final rejectIds = <String>{};

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    if (path == 'inventory.summary') return <String, dynamic>{};
    if (path == 'inventory.movements') return [];
    expect(path, 'inventory.record');
    expect(mutation, isTrue);
    final id = (input as Map)['operationId'] as String;
    expect(
      (await pendingOperations()).map((item) => item['operationId']),
      contains(id),
    );
    if (offline) throw const ApiException('offline');
    if (reject || rejectIds.contains(id))
      throw MovementRejected('invalid', Map<String, dynamic>.from(input));
    sent.add(id);
    applied.add(id);
    if (!started.isCompleted) started.complete();
    await pause?.future;
    if (id == failAt) throw const ApiException('offline');
    return {'movementId': movementId};
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  testWidgets('a failed queue check never shows zero and can be retried', (
    tester,
  ) async {
    const key = 'semel_pending_operations_v1_a';
    FlutterSecureStorage.setMockInitialValues({key: 'unreadable'});
    final api = TestApi()..identifyOperator('a');
    await tester.binding.setSurfaceSize(const Size(400, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      MaterialApp(
        home: StockHome(
          api: api,
          role: 'operator',
          identity: const {
            'user': {'role': 'user'},
          },
          onLogout: () async {},
          onLocaleChanged: (_) async {},
          localeCode: 'fr',
        ),
      ),
    );
    await tester.pumpAndSettle();
    const s = AppStrings('fr');
    expect(find.text(s['queueUnavailable']), findsOneWidget);
    expect(find.text('0'), findsNothing);
    expect(find.text(s['syncOperations']), findsNothing);
    await const FlutterSecureStorage().write(
      key: key,
      value: '[{"operationId":"one"}]',
    );
    final refresh = find.widgetWithText(TextButton, s['refresh']);
    await tester.ensureVisible(refresh);
    await tester.tap(refresh);
    await tester.pumpAndSettle();
    expect(find.text(s['queueUnavailable']), findsNothing);
    expect(find.text(s['syncOperations']), findsOneWidget);
    expect(find.text('1'), findsOneWidget);
  });

  test(
    'switching operators cannot clear another queue or send the next item',
    () async {
      final api = TestApi()..identifyOperator('b');
      await api.recordMovement({'operationId': 'belongs-to-b'});
      api.identifyOperator('a');
      await api.recordMovement({'operationId': 'receipt'});
      await api.recordMovement({'operationId': 'issue'});
      api.offline = false;
      api.pause = Completer<void>();
      final sync = api.syncOperations();
      await api.started.future;
      api.identifyOperator('b');
      api.pause!.complete();
      await expectLater(sync, throwsA(isA<ApiException>()));
      expect(api.sent, ['receipt']);
      expect(
        (await api.pendingOperations()).single['operationId'],
        'belongs-to-b',
      );
      api.identifyOperator('a');
      expect((await api.pendingOperations()).single['operationId'], 'issue');
      expect(await api.syncOperations(), 0);
      expect(api.sent, ['receipt', 'issue']);
    },
  );

  test('a queued write cannot start as a different operator', () async {
    final api = TestApi()..identifyOperator('a');
    final write = api.recordMovement({'operationId': 'first'});
    api.identifyOperator('b');
    await expectLater(write, throwsA(isA<ApiException>()));
    expect(await api.pendingOperations(), isEmpty);
  });

  for (final invalid in [null, '', 'invalid', 0, false]) {
    test(
      'do not acknowledge a movement with invalid receipt [$invalid]',
      () async {
        final api = TestApi()
          ..identifyOperator('a')
          ..offline = false
          ..movementId = invalid;
        expect(await api.recordMovement({'operationId': 'one'}), 1);
        await expectLater(api.syncOperations(), throwsA(isA<ApiException>()));
        expect((await api.pendingOperations()).single['operationId'], 'one');
        api.movementId = TestApi.receipt;
        expect(await api.syncOperations(), 0);
      },
    );
  }

  test(
    'unreadable operations cannot be overwritten or displayed as empty',
    () async {
      const key = 'semel_pending_operations_v1_a';
      const data = '[{"quantity":5}]';
      FlutterSecureStorage.setMockInitialValues({key: data});
      final api = TestApi()..identifyOperator('a');
      await expectLater(api.pendingOperations(), throwsA(isA<ApiException>()));
      await expectLater(
        api.recordMovement({'operationId': 'new'}),
        throwsA(isA<ApiException>()),
      );
      expect(await const FlutterSecureStorage().read(key: key), data);
    },
  );

  test('confirmed movement is removed after sending', () async {
    final api = TestApi()
      ..offline = false
      ..identifyOperator('a');
    expect(await api.recordMovement({'operationId': 'one'}), 0);
    expect(await api.pendingOperations(), isEmpty);
    expect(api.sent, ['one']);
  });

  test(
    'an immediate rejection can be corrected without leaving a queued copy',
    () async {
      final api = TestApi()
        ..offline = false
        ..reject = true
        ..identifyOperator('a');
      await expectLater(
        api.recordMovement({'operationId': 'one'}),
        throwsA(isA<MovementRejected>()),
      );
      expect(await api.pendingOperations(), isEmpty);
    },
  );

  test(
    'a restarted app retries the original id before later movements',
    () async {
      final api = TestApi()..identifyOperator('a');
      expect(await api.recordMovement({'operationId': 'one'}), 1);
      final restored = TestApi()
        ..offline = false
        ..identifyOperator('a');
      expect(await restored.recordMovement({'operationId': 'two'}), 2);
      expect(restored.sent, isEmpty);
      await restored.syncOperations();
      expect(restored.sent, ['one', 'two']);
    },
  );

  test('pending movements are unique and isolated between operators', () async {
    final api = TestApi()..identifyOperator('a');
    await Future.wait([
      api.recordMovement({'operationId': 'first'}),
      api.recordMovement({'operationId': 'first'}),
      api.recordMovement({'operationId': 'second'}),
    ]);
    api.identifyOperator('b');
    expect(await api.pendingOperations(), isEmpty);
    api.identifyOperator('a');
    api.offline = false;
    await Future.wait([api.syncOperations(), api.syncOperations()]);
    expect(api.sent, ['first', 'second']);
  });

  test('discard only removes the confirmed head of the queue', () async {
    final api = TestApi()..identifyOperator('a');
    await api.recordMovement({'operationId': 'one'});
    await api.recordMovement({'operationId': 'two'});
    await api.discardRejected('two');
    expect((await api.pendingOperations()).length, 2);
    await api.discardRejected('one');
    await api.discardRejected('one');
    api.offline = false;
    await api.syncOperations();
    expect(api.sent, ['two']);
  });

  test(
    'a failed movement preserves the remaining sequence for retry',
    () async {
      final api = TestApi()
        ..identifyOperator('a')
        ..failAt = 'two';
      for (final id in ['one', 'two', 'three']) {
        await api.recordMovement({'operationId': id});
      }
      api.offline = false;
      await expectLater(api.syncOperations(), throwsA(isA<ApiException>()));
      expect(api.sent, ['one', 'two']);
      expect((await api.pendingOperations()).length, 2);
      api.failAt = null;
      expect(await api.syncOperations(), 0);
      expect(api.sent, ['one', 'two', 'two', 'three']);
      expect(api.applied, {'one', 'two', 'three'});
    },
  );

  test(
    'a rejected movement is marked and does not block the following ones',
    () async {
      final api = TestApi()
        ..identifyOperator('a')
        ..rejectIds.add('two');
      for (final id in ['one', 'two', 'three']) {
        await api.recordMovement({'operationId': id});
      }
      api.offline = false;
      expect(await api.syncOperations(), 1);
      expect(api.sent, ['one', 'three']);
      final pending = await api.pendingOperations();
      expect(pending.single['operationId'], 'two');
      expect(pending.single['status'], 'rejected');
      expect(pending.single['error'], 'invalid');
      expect(await api.rejectedCount(), 1);
    },
  );

  test('a rejected movement is never retried automatically', () async {
    final api = TestApi()
      ..identifyOperator('a')
      ..rejectIds.add('one');
    await api.recordMovement({'operationId': 'one'});
    await api.recordMovement({'operationId': 'two'});
    api.offline = false;
    expect(await api.syncOperations(), 1);
    expect(api.sent, ['two']);
    // Un second passage ne renvoie pas l'élément refusé.
    expect(await api.syncOperations(), 1);
    expect(api.sent, ['two']);
    expect((await api.pendingOperations()).single['status'], 'rejected');
  });

  test('a rejected movement can be discarded from anywhere in the queue', () async {
    final api = TestApi()
      ..identifyOperator('a')
      ..rejectIds.add('two');
    for (final id in ['one', 'two', 'three']) {
      await api.recordMovement({'operationId': id});
    }
    api.offline = false;
    await api.syncOperations();
    expect((await api.pendingOperations()).single['operationId'], 'two');
    await api.discardRejected('two');
    expect(await api.pendingOperations(), isEmpty);
  });

  test('a pending movement is still only discarded from the head', () async {
    final api = TestApi()..identifyOperator('a');
    await api.recordMovement({'operationId': 'one'});
    await api.recordMovement({'operationId': 'two'});
    await api.discardRejected('two');
    expect((await api.pendingOperations()).length, 2);
  });

  test(
    'deux reconnexions successives : aucun mouvement en attente, solde inchangé',
    () async {
      // Une entrée et une sortie saisies hors ligne, puis deux reconnexions
      // d'affilée (comme un retour de réseau qui clignote). Le mock ne garde
      // que l'identifiant d'opération : la quantité du solde est contrôlée par
      // le serveur sur cet identifiant (un seul mouvement par opération).
      final api = TestApi()..identifyOperator('a');
      await api.recordMovement({'operationId': 'entree'});
      await api.recordMovement({'operationId': 'sortie'});
      expect((await api.pendingOperations()).length, 2);

      api.offline = false;
      expect(await api.syncOperations(), 0);
      expect(api.sent, ['entree', 'sortie']);

      // Seconde reconnexion : rien ne doit repartir.
      expect(await api.syncOperations(), 0);
      expect(api.sent, ['entree', 'sortie']);
      expect(await api.pendingOperations(), isEmpty);
      // Chaque identifiant d'opération n'est appliqué qu'une fois côté serveur.
      expect(api.applied, {'entree', 'sortie'});
    },
  );

  test(
    'après un redémarrage, la seconde reconnexion ne renvoie rien',
    () async {
      final api = TestApi()..identifyOperator('a');
      await api.recordMovement({'operationId': 'entree'});
      await api.recordMovement({'operationId': 'sortie'});

      // Redémarrage de l'application, réseau revenu.
      final restored = TestApi()
        ..offline = false
        ..identifyOperator('a');
      expect(await restored.syncOperations(), 0);
      expect(restored.sent, ['entree', 'sortie']);
      expect(await restored.pendingOperations(), isEmpty);

      // Deuxième reconnexion sans nouveau mouvement.
      expect(await restored.syncOperations(), 0);
      expect(restored.sent, ['entree', 'sortie']);
      expect(restored.applied, {'entree', 'sortie'});
    },
  );
}
