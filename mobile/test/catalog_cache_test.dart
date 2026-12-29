import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/core/catalog_cache.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

/// Tests du cache catalogue local (P0.1 du plan hors-ligne).
///
/// Ils tournent sur `sqflite_common_ffi` : aucune dépendance à un appareil.
void main() {
  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  late CatalogCache cache;

  setUp(() async {
    cache = await CatalogCache.open(path: inMemoryDatabasePath);
  });

  tearDown(() async {
    await cache.close();
  });

  Map<String, dynamic> product({
    required String id,
    required String code,
    String? barcode,
    String? nsn,
    String? nameFr,
    String? nameTr,
    bool isActive = true,
  }) => {
    'id': id,
    'code': code,
    'barcode': barcode,
    'nsn': nsn,
    'nameFr': nameFr,
    'nameTr': nameTr,
    'isActive': isActive,
  };

  test('enregistre puis retrouve un produit par code', () async {
    await cache.upsertAll([
      product(id: '1', code: 'SEM-001', nameFr: 'Vis M6'),
    ]);

    final hit = await cache.findByCode('SEM-001');
    expect(hit, isNotNull);
    expect(hit!['code'], 'SEM-001');
    expect(hit['nameFr'], 'Vis M6');
    expect(hit['fromCache'], isTrue);
  });

  test('résout un code-barres et un NSN', () async {
    await cache.upsertAll([
      product(id: '1', code: 'SEM-001', barcode: '8690000000017'),
      product(id: '2', code: 'SEM-002', nsn: '5305-01-123-4567'),
    ]);

    expect((await cache.findByCode('8690000000017'))!['code'], 'SEM-001');
    expect((await cache.findByCode('5305-01-123-4567'))!['code'], 'SEM-002');
  });

  test('la résolution est insensible à la casse et aux espaces', () async {
    await cache.upsertAll([product(id: '1', code: 'SEM-001')]);
    expect(await cache.findByCode('  sem-001 '), isNotNull);
  });

  test('un code inconnu retourne null', () async {
    await cache.upsertAll([product(id: '1', code: 'SEM-001')]);
    expect(await cache.findByCode('INCONNU'), isNull);
  });

  test('recherche partielle par nom, dans les quatre langues', () async {
    await cache.upsertAll([
      product(id: '1', code: 'SEM-001', nameFr: 'Vis M6 inox'),
      product(id: '2', code: 'SEM-002', nameTr: 'Vida M8'),
    ]);

    expect((await cache.search('vis')).length, 1);
    expect((await cache.search('vida')).single['code'], 'SEM-002');
    expect((await cache.search('SEM-00')).length, 2);
  });

  test('une recherche vide retourne tout le catalogue actif', () async {
    await cache.upsertAll([
      product(id: '1', code: 'SEM-001'),
      product(id: '2', code: 'SEM-002'),
    ]);
    expect((await cache.search('')).length, 2);
  });

  test('une mise à jour ne perd pas les champs absents', () async {
    await cache.upsertAll([
      product(id: '1', code: 'SEM-001', nameFr: 'Vis M6', nsn: '5305-01'),
    ]);
    // Un `products.search` renvoie souvent moins de colonnes.
    await cache.upsertAll([
      {'id': '1', 'code': 'SEM-001', 'nameFr': 'Vis M6 inox'},
    ]);

    final hit = await cache.findByCode('SEM-001');
    expect(hit!['nameFr'], 'Vis M6 inox');
    expect(hit['nsn'], '5305-01');
  });

  test('les produits désactivés sont exclus puis purgés', () async {
    await cache.upsertAll([
      product(id: '1', code: 'SEM-001'),
      product(id: '2', code: 'SEM-002', isActive: false),
    ]);

    expect(await cache.count(), 1);
    expect(await cache.findByCode('SEM-002'), isNull);

    expect(await cache.purgeInactive(), 1);
    expect(await cache.count(), 1);
  });

  test('la date de synchronisation est mémorisée', () async {
    expect(await cache.lastSync(), isNull);
    final at = DateTime(2026, 12, 25, 10, 30);
    await cache.markSynced(at);
    expect(await cache.lastSync(), at);
  });

  test('clear vide produits et métadonnées', () async {
    await cache.upsertAll([product(id: '1', code: 'SEM-001')]);
    await cache.markSynced();
    await cache.clear();
    expect(await cache.count(), 0);
    expect(await cache.lastSync(), isNull);
  });

  test('un produit sans id est indexé par son code', () async {
    await cache.upsertAll([
      {'code': 'SEM-777', 'nameFr': 'Sans identifiant'},
    ]);
    expect(await cache.findByCode('SEM-777'), isNotNull);
  });

  test('retrouve une pièce par sa référence alternative hors ligne', () async {
    await cache.upsertAll([
      {
        'id': '1',
        'code': 'SEM-001',
        'nameFr': 'Filtre à huile',
        'alternates': ['ALT-9001', 'OLD-42'],
      },
    ]);

    final hit = await cache.findByCode('alt-9001');
    expect(hit, isNotNull);
    expect(hit!['code'], 'SEM-001');
    expect(hit['alternates'], ['ALT-9001', 'OLD-42']);
    expect((await cache.search('old-42')).single['code'], 'SEM-001');
  });

  test('une mise à jour partielle conserve les références alternatives', () async {
    await cache.upsertAll([
      {'id': '1', 'code': 'SEM-001', 'alternates': ['ALT-9001']},
    ]);
    await cache.upsertAll([
      {'id': '1', 'code': 'SEM-001', 'nameFr': 'Filtre à huile'},
    ]);
    expect(await cache.findByCode('ALT-9001'), isNotNull);
  });
}
