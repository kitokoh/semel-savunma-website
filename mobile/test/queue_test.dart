import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/stock_api.dart';

class TestApi extends StockApi {
  final sent = <String>[];
  String? failAt;
  bool offline = true;
  bool reject = false;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    expect(path, 'inventory.record');
    expect(mutation, isTrue);
    final id = (input as Map)['operationId'] as String;
    expect((await pendingOperations()).first['operationId'], id);
    if (offline) throw const ApiException('offline');
    if (reject)
      throw MovementRejected('invalid', Map<String, dynamic>.from(input));
    sent.add(id);
    if (id == failAt) throw const ApiException('offline');
    return {'movementId': id};
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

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
    },
  );
}
