import 'dart:async';
import 'dart:convert';

import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

/// Cache local du catalogue produits (P0.1 du plan hors-ligne).
///
/// Objectif : permettre de composer un mouvement **sans réseau**.
/// Le cache est alimenté par chaque réponse `inventory.products` réussie et
/// par une synchronisation complète au démarrage quand le réseau est là.
///
/// Le cache n'est jamais une source de vérité : le serveur reste autoritaire.
/// Il ne sert qu'à la recherche et à la résolution d'un code scanné.
class CatalogCache {
  CatalogCache._(this._db);

  final Database _db;

  static const _table = 'products_cache';
  static const _meta = 'catalog_meta';
  static const _schemaVersion = 2;

  /// Ouvre (ou crée) la base. `path` est injectable pour les tests.
  static Future<CatalogCache> open({String? path}) async {
    final dbPath = path ?? p.join(await getDatabasesPath(), 'semel_catalog.db');
    final db = await openDatabase(
      dbPath,
      version: _schemaVersion,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE $_table (
            id TEXT PRIMARY KEY,
            code TEXT,
            barcode TEXT,
            stock_code TEXT,
            nsn TEXT,
            part_number TEXT,
            name_fr TEXT,
            name_en TEXT,
            name_tr TEXT,
            name_uk TEXT,
            unit TEXT,
            platform TEXT,
            image_key TEXT,
            alternates TEXT,
            is_active INTEGER NOT NULL DEFAULT 1,
            updated_at INTEGER NOT NULL
          )
        ''');
        await db.execute(
          'CREATE INDEX idx_products_code ON $_table(code)',
        );
        await db.execute(
          'CREATE INDEX idx_products_barcode ON $_table(barcode)',
        );
        await db.execute('''
          CREATE TABLE $_meta (
            key TEXT PRIMARY KEY,
            value TEXT
          )
        ''');
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        // v2 : références alternatives (codes fournisseur, anciens codes).
        if (oldVersion < 2) {
          await db.execute('ALTER TABLE $_table ADD COLUMN alternates TEXT');
        }
      },
    );
    return CatalogCache._(db);
  }

  Future<void> close() => _db.close();

  /// Enregistre ou met à jour une liste de produits venus du serveur.
  ///
  /// Les champs absents ne sont pas écrasés : un `products.search` renvoie
  /// souvent moins de colonnes qu'un `products.detail`.
  Future<void> upsertAll(List<Map<String, dynamic>> products) async {
    if (products.isEmpty) return;
    final now = DateTime.now().millisecondsSinceEpoch;

    // Les lignes déjà connues sont relues pour ne pas écraser un champ par
    // `null` quand la réponse réseau est partielle (products.search renvoie
    // moins de colonnes que products.detail).
    final ids = <String>[];
    for (final raw in products) {
      final id = _idOf(raw);
      if (id != null) ids.add(id);
    }
    final existing = <String, Map<String, Object?>>{};
    if (ids.isNotEmpty) {
      final placeholders = List.filled(ids.length, '?').join(',');
      final rows = await _db.query(
        _table,
        where: 'id IN ($placeholders)',
        whereArgs: ids,
      );
      for (final row in rows) {
        existing[row['id'] as String] = row;
      }
    }

    final batch = _db.batch();
    for (final raw in products) {
      final id = _idOf(raw);
      if (id == null) continue;
      final prev = existing[id];
      String? pick(String column, Object? value) {
        final next = _str(value);
        if (next != null) return next;
        return prev?[column] as String?;
      }

      batch.insert(
        _table,
        {
          'id': id,
          'code': pick('code', raw['code']),
          'barcode': pick('barcode', raw['barcode']),
          'stock_code': pick('stock_code', raw['stockCode']),
          'nsn': pick('nsn', raw['nsn']),
          'part_number': pick('part_number', raw['partNumber']),
          'name_fr': pick('name_fr', raw['nameFr']),
          'name_en': pick('name_en', raw['nameEn']),
          'name_tr': pick('name_tr', raw['nameTr']),
          'name_uk': pick('name_uk', raw['nameUk']),
          'unit': pick('unit', raw['unit']),
          'platform': pick('platform', raw['platform']),
          'image_key': pick('image_key', raw['imageKey']),
          'alternates': _alternatesOf(raw) ?? prev?['alternates'] as String?,
          'is_active': raw['isActive'] == false
              ? 0
              : (raw['isActive'] == true
                    ? 1
                    : (prev?['is_active'] as int? ?? 1)),
          'updated_at': now,
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Recherche locale : code, code-barres, code stock, NSN, référence, nom.
  ///
  /// Retourne des maps au même format que `inventory.products` pour que les
  /// écrans existants n'aient rien à changer.
  Future<List<Map<String, dynamic>>> search(String term, {int limit = 50}) async {
    final q = term.trim().toLowerCase();
    final rows = q.isEmpty
        ? await _db.query(
            _table,
            where: 'is_active = 1',
            orderBy: 'code COLLATE NOCASE',
            limit: limit,
          )
        : await _db.query(
            _table,
            where: '''
              is_active = 1 AND (
                lower(code) LIKE ? OR
                lower(barcode) LIKE ? OR
                lower(stock_code) LIKE ? OR
                lower(nsn) LIKE ? OR
                lower(part_number) LIKE ? OR
                lower(alternates) LIKE ? OR
                lower(name_fr) LIKE ? OR
                lower(name_en) LIKE ? OR
                lower(name_tr) LIKE ? OR
                lower(name_uk) LIKE ?
              )
            ''',
            whereArgs: List.filled(10, '%$q%'),
            orderBy: 'code COLLATE NOCASE',
            limit: limit,
          );
    return rows.map(_toProduct).toList(growable: false);
  }

  /// Résolution exacte d'un code scanné (code, code-barres, code stock, NSN,
  /// référence). Retourne `null` si aucun produit ne correspond exactement.
  Future<Map<String, dynamic>?> findByCode(String identifier) async {
    final q = identifier.trim().toLowerCase();
    if (q.isEmpty) return null;
    final rows = await _db.query(
      _table,
      where: '''
        is_active = 1 AND (
          lower(code) = ? OR
          lower(barcode) = ? OR
          lower(stock_code) = ? OR
          lower(nsn) = ? OR
          lower(part_number) = ? OR
          lower(alternates) LIKE ?
        )
      ''',
      whereArgs: [...List.filled(5, q), '%"$q"%'],
      limit: 1,
    );
    return rows.isEmpty ? null : _toProduct(rows.first);
  }

  Future<int> count() async {
    final rows = await _db.rawQuery(
      'SELECT COUNT(*) AS n FROM $_table WHERE is_active = 1',
    );
    return (rows.first['n'] as int?) ?? 0;
  }

  /// Date de la dernière synchronisation complète, ou `null`.
  Future<DateTime?> lastSync() async {
    final rows = await _db.query(
      _meta,
      where: 'key = ?',
      whereArgs: ['last_sync'],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final value = int.tryParse(rows.first['value']?.toString() ?? '');
    return value == null
        ? null
        : DateTime.fromMillisecondsSinceEpoch(value);
  }

  Future<void> markSynced([DateTime? at]) async {
    await _db.insert(
      _meta,
      {
        'key': 'last_sync',
        'value': (at ?? DateTime.now()).millisecondsSinceEpoch.toString(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Supprime les produits désactivés côté serveur (P1.3).
  Future<int> purgeInactive() async {
    return _db.delete(_table, where: 'is_active = 0');
  }

  /// Vide entièrement le cache (déconnexion, changement de compte).
  Future<void> clear() async {
    await _db.delete(_table);
    await _db.delete(_meta);
  }

  static String? _idOf(Map<String, dynamic> raw) {
    final id = raw['id']?.toString().trim();
    if (id != null && id.isNotEmpty) return id;
    final code = raw['code']?.toString().trim();
    if (code != null && code.isNotEmpty) return 'code:$code';
    return null;
  }

  /// Sérialise les références alternatives en JSON pour la recherche locale.
  ///
  /// Le serveur renvoie `alternates` sous forme de liste de chaînes ; on la
  /// stocke telle quelle pour retrouver une pièce par une référence
  /// alternative même hors ligne.
  static String? _alternatesOf(Map<String, dynamic> raw) {
    final value = raw['alternates'];
    if (value is! List) return null;
    final items = value
        .map((item) => item?.toString().trim() ?? '')
        .where((item) => item.isNotEmpty)
        .toList(growable: false);
    if (items.isEmpty) return null;
    return jsonEncode(items);
  }

  static List<String>? _alternatesFrom(Object? value) {
    if (value is! String || value.isEmpty) return null;
    try {
      final decoded = jsonDecode(value);
      if (decoded is! List) return null;
      return decoded.map((item) => item.toString()).toList(growable: false);
    } catch (_) {
      return null;
    }
  }

  static String? _str(Object? value) {
    if (value == null) return null;
    final s = value.toString().trim();
    return s.isEmpty ? null : s;
  }

  static Map<String, dynamic> _toProduct(Map<String, Object?> row) => {
    'id': row['id'],
    'code': row['code'],
    'barcode': row['barcode'],
    'stockCode': row['stock_code'],
    'nsn': row['nsn'],
    'partNumber': row['part_number'],
    'nameFr': row['name_fr'],
    'nameEn': row['name_en'],
    'nameTr': row['name_tr'],
    'nameUk': row['name_uk'],
    'unit': row['unit'],
    'platform': row['platform'],
    'imageKey': row['image_key'],
    'alternates': _alternatesFrom(row['alternates']),
    'isActive': row['is_active'] == 1,
    'fromCache': true,
  };
}
