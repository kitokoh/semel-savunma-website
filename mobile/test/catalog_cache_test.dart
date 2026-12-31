import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/core/catalog_cache.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

/// Tests du cache catalogue local (P0.1 du plan hors-ligne) et du
/// cloisonnement par serveur et compte (BU, #79).
///
/// Ils tournent sur `sqflite_common_ffi` : aucune dépendance à un appareil.
void main() {
  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  late CatalogCache cache;

  setUp(() async {
    cache = await CatalogCache.open(
      path: inMemoryDatabasePath,
      scope: const CatalogScope(server: 'semel-a', account: 'compte-a'),
    );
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

  // ── Cloisonnement par serveur et compte ─────────────────────────────────

  const serverA = CatalogScope(server: 'https://semel-a.test', account: 'compte-a');
  const serverB = CatalogScope(server: 'https://semel-b.test', account: 'compte-a');
  const otherAccount = CatalogScope(
    server: 'https://semel-a.test',
    account: 'compte-b',
  );

  test('deux comptes du même serveur ne voient pas leurs produits', () async {
    cache.setScope(serverA);
    await cache.upsertAll([
      product(id: '1', code: 'SEM-A-001', nameFr: 'Produit du compte A'),
    ]);
    await cache.markSynced(DateTime(2026, 12, 30, 9));

    cache.setScope(otherAccount);
    expect(await cache.count(), 0);
    expect(await cache.findByCode('SEM-A-001'), isNull);
    expect(await cache.search('produit'), isEmpty);
    expect(await cache.lastSync(), isNull);

    await cache.upsertAll([
      product(id: '1', code: 'SEM-B-001', nameFr: 'Produit du compte B'),
    ]);

    // Retour au premier compte : ses données sont intactes et il ne voit pas
    // celles du second.
    cache.setScope(serverA);
    expect(await cache.count(), 1);
    expect((await cache.findByCode('SEM-A-001'))!['nameFr'], 'Produit du compte A');
    expect(await cache.findByCode('SEM-B-001'), isNull);
    expect(await cache.lastSync(), DateTime(2026, 12, 30, 9));
  });

  test('deux serveurs du même compte ne partagent pas le cache', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);

    cache.setScope(serverB);
    expect(await cache.count(), 0);
    expect(await cache.findByCode('SEM-A-001'), isNull);

    await cache.upsertAll([product(id: '1', code: 'SEM-B-001')]);

    cache.setScope(serverA);
    expect(await cache.findByCode('SEM-A-001'), isNotNull);
    expect(await cache.findByCode('SEM-B-001'), isNull);
  });

  test('sans portée connue, le cache ne répond rien et n’écrit rien', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);

    cache.clearScope();
    expect(cache.hasScope, isFalse);
    expect(await cache.count(), 0);
    expect(await cache.search(''), isEmpty);
    expect(await cache.findByCode('SEM-A-001'), isNull);
    expect(await cache.lastSync(), isNull);

    await cache.upsertAll([product(id: '2', code: 'SEM-X-002')]);
    await cache.markSynced();
    expect(await cache.purgeInactive(), 0);

    // Rien n'a été écrit sous une portée nulle.
    cache.setScope(serverA);
    expect(await cache.count(), 1);
    expect(await cache.findByCode('SEM-X-002'), isNull);
    expect(await cache.lastSync(), isNull);
  });

  test('clear ne vide que la portée active, sans toucher l’autre', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);
    await cache.markSynced();

    cache.setScope(otherAccount);
    await cache.upsertAll([product(id: '1', code: 'SEM-B-001')]);
    await cache.clear();

    expect(await cache.count(), 0);
    expect(await cache.lastSync(), isNull);

    cache.setScope(serverA);
    expect(await cache.count(), 1);
    expect(await cache.lastSync(), isNotNull);
  });

  test('la purge des inactifs est limitée à la portée active', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001', isActive: false)]);
    cache.setScope(otherAccount);
    await cache.upsertAll([product(id: '1', code: 'SEM-B-001', isActive: false)]);

    expect(await cache.purgeInactive(), 1);
    cache.setScope(serverA);
    expect(await cache.purgeInactive(), 1);
  });

  test('CatalogScope normalise serveur et compte', () {
    const raw = CatalogScope(
      server: '  HTTPS://Semel-A.test/ ',
      account: ' Compte-A ',
    );
    final normalized = CatalogScope.of(raw.server, raw.account);
    expect(normalized.server, 'https://semel-a.test');
    expect(normalized.account, 'compte-a');
    expect(normalized, serverA);
    expect(normalized.key, 'https://semel-a.test|compte-a');
    expect(
      CatalogScope.of('   ', 'a').isValid,
      isFalse,
    );
    expect(CatalogScope.of('https://semel-a.test', '  ').isValid, isFalse);
  });

  // ── Réponses tardives ───────────────────────────────────────────────────

  test('une réponse tardive revient au compte qui l’a demandée, jamais au compte actif', () async {
    cache.setScope(serverA);
    // La requête part pour A ; avant la réponse, la session bascule sur B.
    final late = [product(id: '1', code: 'SEM-LATE-001')];
    cache.setScope(otherAccount);
    expect(await cache.findByCode('SEM-LATE-001'), isNull);
    expect(await cache.search('LATE'), isEmpty);

    // La réponse porte la portée de la requête : elle atterrit chez A, pas
    // chez le compte actif (B).
    await cache.upsertAll(late, scope: serverA);
    expect(await cache.findByCode('SEM-LATE-001'), isNull);
    expect(await cache.count(), 0);

    cache.setScope(serverA);
    expect((await cache.findByCode('SEM-LATE-001'))!['code'], 'SEM-LATE-001');
  });

  test('une réponse tardive sans portée explicite ne part pas chez le compte actif', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);

    cache.setScope(otherAccount);
    // Écriture lancée sans portée : elle tombe dans la portée active (B),
    // jamais dans celle de A.
    await cache.upsertAll([product(id: '2', code: 'SEM-LATE-002')]);
    expect(await cache.findByCode('SEM-LATE-002'), isNotNull);

    cache.setScope(serverA);
    expect(await cache.findByCode('SEM-LATE-002'), isNull);
    expect(await cache.count(), 1);
  });

  test('une recherche tardive ne rend que les produits de la portée active', () async {
    cache.setScope(serverA);
    await cache.upsertAll([
      product(id: '1', code: 'SEM-A-001', nameFr: 'Filtre A'),
    ]);
    final pending = cache.search('filtre');
    cache.setScope(otherAccount);
    // La recherche a été lancée sous A : sa réponse reste celle de A.
    expect((await pending).single['code'], 'SEM-A-001');

    // Et une recherche lancée sous B ne voit jamais les produits de A.
    expect(await cache.search('filtre'), isEmpty);

    cache.setScope(serverA);
    final again = await cache.search('filtre');
    expect(again.length, 1);
    expect(again.single['code'], 'SEM-A-001');
  });

  test('une lecture et une écriture concurrentes restent cloisonnées', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);
    final other = CatalogScope.of(serverB.server, serverB.account);

    await Future.wait([
      cache.search('SEM-A'),
      () async {
        cache.setScope(other);
        await cache.upsertAll([product(id: '1', code: 'SEM-B-001')]);
      }(),
    ]);

    cache.setScope(serverA);
    expect(await cache.findByCode('SEM-A-001'), isNotNull);
    expect(await cache.findByCode('SEM-B-001'), isNull);
  });

  // ── Cache corrompu ─────────────────────────────────────────────────────

  group('cache corrompu', () {
    late Directory dir;

    setUp(() async {
      dir = await Directory.systemTemp.createTemp('semel-catalog-corrupt-');
    });

    tearDown(() async {
      if (await dir.exists()) await dir.delete(recursive: true);
    });

    Future<CatalogCache> openAt(String path) => CatalogCache.open(
      path: path,
      scope: serverA,
    );

    test('un fichier tronqué est mis de côté, jamais supprimé, et une base neuve s’ouvre', () async {
      final path = '${dir.path}/semel_catalog.db';
      await File(path).writeAsBytes(
        Uint8List.fromList(List.generate(64, (i) => i % 256)),
      );

      final reopened = await openAt(path);
      expect(await reopened.count(), 0);
      await reopened.upsertAll([product(id: '1', code: 'SEM-NEW-001')]);
      expect(await reopened.findByCode('SEM-NEW-001'), isNotNull);
      await reopened.close();

      final quarantined = dir
          .listSync()
          .map((e) => e.path.split(Platform.pathSeparator).last)
          .where((name) => name.startsWith('semel_catalog.db.corrupt-'))
          .toList();
      expect(quarantined, isNotEmpty);
      expect(
        await File('${dir.path}/${quarantined.first}').length(),
        greaterThan(0),
      );
      expect(await File(path).exists(), isTrue);
    });

    test('une base SQLite valide mais sans nos tables est recréée', () async {
      final path = '${dir.path}/semel_catalog.db';
      // Base étrangère ouverte SANS option de version, comme une autre
      // application qui utiliserait ce fichier : elle ne porte ni nos tables
      // ni de numéro de version.
      final foreign = await databaseFactory.openDatabase(path);
      await foreign.execute('CREATE TABLE autre (x TEXT)');
      await foreign.insert('autre', {'x': 'consigne'});
      await foreign.close();

      // Ouverture normale : une base SQLite valide mais étrangère (sans nos
      // tables) est mise de côté telle quelle, jamais supprimée ni modifiée
      // en place, puis une base neuve est créée.
      final reopened = await openAt(path);
      expect(await reopened.count(), 0);
      await reopened.upsertAll([product(id: '1', code: 'SEM-NEW-002')]);
      expect(await reopened.findByCode('SEM-NEW-002'), isNotNull);
      await reopened.close();

      // La base étrangère a été mise de côté telle quelle : un fichier
      // `.corrupt-<horodatage>` (avec ses suffixes -wal/-shm) contient encore
      // la table `autre`.
      final quarantined = dir
          .listSync()
          .map((e) => e.path)
          .where((p) =>
              p.contains('semel_catalog.db.corrupt-') &&
              !p.endsWith('-wal') &&
              !p.endsWith('-shm'))
          .toList();
      expect(quarantined, isNotEmpty);
      final check = await databaseFactory.openDatabase(
        quarantined.first,
        options: OpenDatabaseOptions(readOnly: true),
      );
      expect(
        (await check.query('autre')).single['x'],
        'consigne',
      );
      await check.close();
    });

    test('une base corrompue en cours de lecture est isolée sans bloquer l’application', () async {
      final path = '${dir.path}/semel_catalog.db';
      var c = await openAt(path);
      await c.upsertAll([product(id: '1', code: 'SEM-001')]);
      await c.close();

      // Altère le fichier après fermeture : l'ouverture suivante le détecte.
      final file = File(path);
      final bytes = await file.readAsBytes();
      await file.writeAsBytes(bytes.sublist(0, bytes.length ~/ 2));

      c = await openAt(path);
      expect(await c.count(), 0);
      await c.upsertAll([product(id: '2', code: 'SEM-002')]);
      expect(await c.findByCode('SEM-002'), isNotNull);
      await c.close();
    });
  });

  // ── Reconnexion ────────────────────────────────────────────────────────

  test('après reconnexion du même compte, les données du cache restent disponibles', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);
    await cache.markSynced(DateTime(2026, 12, 30, 9));

    // Déconnexion puis reconnexion : la portée est oubliée puis rétablie.
    cache.clearScope();
    expect(await cache.count(), 0);
    cache.setScope(CatalogScope.of(serverA.server.toUpperCase(), serverA.account));

    expect(await cache.count(), 1);
    expect((await cache.findByCode('SEM-A-001'))!['code'], 'SEM-A-001');
    expect(await cache.lastSync(), DateTime(2026, 12, 30, 9));
  });

  test('la reconnexion sous un autre compte ne montre pas le cache du précédent', () async {
    cache.setScope(serverA);
    await cache.upsertAll([product(id: '1', code: 'SEM-A-001')]);
    cache.clearScope();
    cache.setScope(otherAccount);

    expect(await cache.count(), 0);
    expect(await cache.findByCode('SEM-A-001'), isNull);
    expect(await cache.search('SEM'), isEmpty);
  });
}
