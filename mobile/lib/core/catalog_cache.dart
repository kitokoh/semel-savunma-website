import 'dart:async';
import 'dart:convert';
import 'dart:io' show File, FileSystemException;

import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

/// Identité d'un cache local : un serveur et un compte.
///
/// Le cache ne mélange jamais deux serveurs ni deux comptes : les clés
/// incluent cette portée (`server|account`). Un compte sans portée connue
/// (session expirée, `auth.me` en échec) n'a pas accès au cache, ce qui évite
/// d'afficher les produits d'un autre compte.
class CatalogScope {
  const CatalogScope({required this.server, required this.account});

  final String server;
  final String account;

  /// Normalise les deux valeurs (espaces, casse, chemin de l'URL).
  factory CatalogScope.of(String server, String account) {
    return CatalogScope(
      server: _normalizeServer(server),
      account: account.trim().toLowerCase(),
    );
  }

  bool get isValid => server.isNotEmpty && account.isNotEmpty;

  String get key => '$server|$account';

  static String _normalizeServer(String value) {
    var server = value.trim().toLowerCase();
    while (server.endsWith('/')) {
      server = server.substring(0, server.length - 1);
    }
    return server;
  }

  @override
  bool operator ==(Object other) =>
      other is CatalogScope && other.server == server && other.account == account;

  @override
  int get hashCode => Object.hash(server, account);

  @override
  String toString() => '$server|$account';
}

/// Cache local du catalogue produits (P0.1 du plan hors-ligne).
///
/// Objectif : permettre de composer un mouvement **sans réseau**.
/// Le cache est alimenté par chaque réponse `inventory.products` réussie et
/// par une synchronisation complète au démarrage quand le réseau est là.
///
/// Le cache n'est jamais une source de vérité : le serveur reste autoritaire.
/// Il ne sert qu'à la recherche et à la résolution d'un code scanné.
///
/// Cloisonnement : chaque ligne porte une portée `scope` (serveur|compte).
/// Toute lecture ou écriture est filtrée par la portée active ; sans portée,
/// le cache répond vide et n'écrit rien. Les produits d'un compte ne sont donc
/// jamais visibles depuis un autre compte, ni d'un serveur à l'autre.
class CatalogCache {
  CatalogCache._(this._db, {this._scope});

  final Database _db;
  CatalogScope? _scope;

  static const _table = 'products_cache';
  static const _meta = 'catalog_meta';
  static const _schemaVersion = 3;

  /// Portée active (serveur|compte), ou `null` tant que la session n'est pas
  /// connue.
  CatalogScope? get scope => _scope;

  bool get hasScope => _scope?.isValid == true;

  /// Change la portée active. Ne modifie ni n'efface aucune ligne : un autre
  /// compte retrouve ses propres produits, les mouvements en attente restent
  /// dans leur file chiffrée (`semel_pending_operations_v1_<operateur>`).
  void setScope(CatalogScope? scope) {
    _scope = (scope != null && scope.isValid) ? scope : null;
  }

  /// Oublie la portée (déconnexion, session expirée).
  void clearScope() {
    _scope = null;
  }

  /// Ouvre (ou crée) la base. `path` est injectable pour les tests.
  ///
  /// Une base corrompue ou illisible (fichier tronqué, en-tête SQLite
  /// invalide, erreur d'ouverture) est mise de côté — renommée, jamais
  /// supprimée — puis remplacée par une base neuve. Le chemin des mouvements
  /// en attente (stockage sécurisé) n'est jamais touché.
  static Future<CatalogCache> open({
    String? path,
    CatalogScope? scope,
    DatabaseFactory? factory,
  }) async {
    final dbPath = path ?? p.join(await getDatabasesPath(), 'semel_catalog.db');
    final dbFactory = factory ?? databaseFactory;
    Database db;
    try {
      db = await _openDatabase(dbFactory, dbPath);
    } catch (error) {
      // Une base abîmée ne doit pas bloquer le démarrage : on la met de côté
      // et on repart d'une base neuve. Aucun fichier n'est supprimé.
      if (!await _quarantine(dbPath, error)) rethrow;
      db = await _openDatabase(dbFactory, dbPath);
    }
    final cache = CatalogCache._(db, scope: scope);
    // Contrôle d'intégrité et de schéma. Un fichier abîmé (`quick_check` en
    // échec) est mis de côté ; une base SQLite valide mais étrangère (sans
    // nos tables, ou avec l'ancien schéma sans portée) est mise de côté elle
    // aussi, telle quelle et jamais supprimée.
    var healthy = false;
    try {
      await cache._checkIntegrity();
      healthy = await _schemaOf(db);
    } catch (_) {
      healthy = false;
    }
    if (healthy) return cache;

    // Une base étrangère (ou abîmée) est mise de côté telle quelle, jamais
    // supprimée : le fichier est renommé en `.corrupt-<horodatage>` (avec ses
    // suffixes `-wal`, `-shm`, `-journal`), puis une base neuve est créée.
    await db.close();
    final moved = await _quarantine(dbPath, const FormatException('schema'));
    if (!moved) {
      // Le fichier n'a pas pu être déplacé (verrou tenu par le système) :
      // écrire dans une base neuve au même chemin reviendrait à écraser la
      // base étrangère sans l'avoir mise de côté. On reprend la base
      // ouverte, telle quelle ; le cache restera vide tant qu'elle ne porte
      // pas nos tables.
      throw const FormatException('locked catalog');
    }
    // Le chemin est libre : base neuve, créée par `onCreate` (version
    // courante) ou par ce filet si l'ouverture n'a pas créé les tables.
    final fresh = await _openDatabase(dbFactory, dbPath);
    if (!await _schemaOf(fresh)) {
      await _createSchema(fresh);
    }
    return CatalogCache._(fresh, scope: scope);
  }

  static Future<void> _createSchema(DatabaseExecutor db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $_table (
        scope TEXT NOT NULL,
        id TEXT NOT NULL,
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
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (scope, id)
      )
    ''');
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_products_scope_code ON $_table(scope, code)',
    );
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_products_scope_barcode ON $_table(scope, barcode)',
    );
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $_meta (
        scope TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (scope, key)
      )
    ''');
  }

  static Future<Database> _openDatabase(
    DatabaseFactory factory,
    String dbPath,
  ) {
    return factory.openDatabase(
      dbPath,
      options: OpenDatabaseOptions(
        singleInstance: false,
        version: _schemaVersion,
        // SQLite also calls onCreate for existing databases at user_version 0.
        // Check the owner before onCreate/onUpgrade can write anything.
        onConfigure: (db) async {
          final foreign = await db.rawQuery(
            "SELECT 1 FROM sqlite_master WHERE type='table' "
            "AND name NOT LIKE 'sqlite_%' AND name NOT IN (?,?, 'android_metadata') LIMIT 1",
            [_table, _meta],
          );
          if (foreign.isNotEmpty) throw const FormatException('foreign schema');
        },
        onCreate: (db, version) async {
          await _createSchema(db);
        },
        onUpgrade: (db, oldVersion, newVersion) async {
          await _migrate(db, oldVersion);
        },
        onDowngrade: (db, oldVersion, newVersion) async {
          // Une base plus récente que l'application (retour arrière) n'est pas
          // détruite : on garde la structure et on vide seulement le cache,
          // qui sera resynchronisé.
          await _resetCache(db);
        },
      ),
    );
  }

  /// Migrations de schéma.
  ///
  /// v2 : références alternatives. v3 : cloisonnement par portée. Les lignes
  /// d'avant le cloisonnement n'ont pas de portée identifiable : elles sont
  /// retirées du cache (jamais des données métier), qui sera resynchronisé.
  static Future<void> _migrate(Database db, int oldVersion) async {
    if (oldVersion < 3) {
      await db.execute('DROP TABLE IF EXISTS $_table');
      await db.execute('DROP TABLE IF EXISTS $_meta');
      await _createSchema(db);
    }
  }

  static Future<void> _resetCache(Database db) async {
    try {
      await db.delete(_table);
    } catch (_) {
      // Table absente (base neuve ou déjà migrée).
    }
    try {
      await db.delete(_meta);
    } catch (_) {
      // Table absente.
    }
  }

  /// Met le fichier abîmé de côté sans le supprimer.
  ///
  /// Le suffixe `-wal`, `-shm`, `-journal` est conservé après `.corrupt-<horodatage>`
  /// pour qu'une base SQLite mettant ses pages à jour à côté du fichier
  /// principal reste relisible dans son intégralité.
  static Future<bool> _quarantine(String dbPath, Object error) async {
    if (dbPath == inMemoryDatabasePath) return true;
    final stamp = DateTime.now().millisecondsSinceEpoch;
    // Le gestionnaire SQLite peut encore tenir le fichier un court instant
    // après `close()` (surtout sous Windows) : quelques essais espacés.
    for (var attempt = 0; attempt < 5; attempt++) {
      var moved = true;
      for (final suffix in ['', '-wal', '-shm', '-journal']) {
        final source = File('$dbPath$suffix');
        try {
          if (await source.exists()) {
            await source.rename('$dbPath.corrupt-$stamp$suffix');
          }
        } on FileSystemException {
          // Un fichier verrouillé ou déjà absent n'empêche pas la suite ;
          // seul le fichier principal compte pour le contrôle du déplacement.
          if (suffix.isEmpty) moved = false;
        }
      }
      if (moved) return true;
      await Future<void>.delayed(Duration(milliseconds: 40 * (attempt + 1)));
    }
    return false;
  }

  /// Vérifie que la base ouverte est bien notre cache.
  ///
  /// `PRAGMA quick_check` détecte un fichier abîmé (pages illisibles, en-tête
  /// incohérent). Le schéma est contrôlé à part : une base SQLite valide mais
  /// étrangère (autre application, schéma d'une version antérieure) ne doit
  /// pas être confondue avec un fichier corrompu — elle est mise de côté
  /// telle quelle, sans être supprimée.
  Future<void> _checkIntegrity() async {
    final rows = await _db.rawQuery('PRAGMA quick_check');
    final value = rows.isEmpty
        ? null
        : rows.first.values.map((v) => v?.toString().toLowerCase()).join(' ');
    if (value != 'ok') {
      throw const FormatException('integrity');
    }
  }

  /// `true` quand nos deux tables (produits et métadonnées) sont présentes
  /// avec la clé de portée attendue.
  static Future<bool> _schemaOf(Database db) async {
    final tables = await db.rawQuery(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (?, ?)",
      [_table, _meta],
    );
    if (tables.length != 2) return false;
    final columns = await db.rawQuery('PRAGMA table_info($_table)');
    return columns.any((c) => c['name'] == 'scope');
  }

  Future<void> close() => _db.close();

  /// Enregistre ou met à jour une liste de produits venus du serveur.
  ///
  /// Les champs absents ne sont pas écrasés : un `products.search` renvoie
  /// souvent moins de colonnes qu'un `products.detail`.
  Future<void> upsertAll(
    List<Map<String, dynamic>> products, {
    CatalogScope? scope,
  }) async {
    // La portée est celle de la requête qui a produit la réponse : une
    // réponse tardive revient dans le compte qui l'a demandée, jamais dans
    // celui qui est actif au moment où elle arrive.
    final target = scope ?? _scope;
    if (target == null || !target.isValid || products.isEmpty) return;
    final now = DateTime.now().millisecondsSinceEpoch;

    // Une seule transaction pour la lecture des lignes connues et l'écriture
    // du lot : une recherche ou un changement de portée concurrent ne peut
    // pas s'intercaler entre les deux.
    await _db.transaction((txn) async {
      await _upsertBatch(txn, target, products, now);
    });
  }

  Future<void> _upsertBatch(
    DatabaseExecutor txn,
    CatalogScope target,
    List<Map<String, dynamic>> products,
    int now,
  ) async {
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
      final rows = await txn.query(
        _table,
        where: 'scope = ? AND id IN ($placeholders)',
        whereArgs: [target.key, ...ids],
      );
      for (final row in rows) {
        existing[row['id'] as String] = row;
      }
    }

    final batch = txn.batch();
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
          'scope': target.key,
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
  /// écrans existants n'aient rien à changer. Sans portée connue, la
  /// recherche est vide : on n'affiche jamais le catalogue d'un autre compte.
  Future<List<Map<String, dynamic>>> search(String term, {int limit = 50, int offset = 0}) async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return const [];
    final q = term.trim().toLowerCase();
    final rows = q.isEmpty
        ? await _db.query(
            _table,
            where: 'scope = ? AND is_active = 1',
            whereArgs: [scope.key],
            orderBy: 'code COLLATE NOCASE, id',
            limit: limit, offset: offset,
          )
        : await _db.query(
            _table,
            where: '''
              scope = ? AND is_active = 1 AND (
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
            whereArgs: [scope.key, ...List.filled(10, '%$q%')],
            orderBy: 'code COLLATE NOCASE, id',
            limit: limit, offset: offset,
          );
    return rows.map(_toProduct).toList(growable: false);
  }

  /// Résolution exacte d'un code scanné (code, code-barres, code stock, NSN,
  /// référence). Retourne `null` si aucun produit ne correspond exactement.
  Future<Map<String, dynamic>?> findByCode(String identifier) async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return null;
    final q = identifier.trim().toLowerCase();
    if (q.isEmpty) return null;
    final rows = await _db.query(
      _table,
      where: '''
        scope = ? AND is_active = 1 AND (
          lower(code) = ? OR
          lower(barcode) = ? OR
          lower(stock_code) = ? OR
          lower(nsn) = ? OR
          lower(part_number) = ? OR
          lower(alternates) LIKE ?
        )
      ''',
      whereArgs: [scope.key, ...List.filled(5, q), '%"$q"%'],
      limit: 1,
    );
    return rows.isEmpty ? null : _toProduct(rows.first);
  }

  Future<int> count() async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return 0;
    final rows = await _db.rawQuery(
      'SELECT COUNT(*) AS n FROM $_table WHERE scope = ? AND is_active = 1',
      [scope.key],
    );
    return (rows.first['n'] as int?) ?? 0;
  }

  /// Date de la dernière synchronisation complète de la portée active.
  Future<DateTime?> lastSync() async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return null;
    final rows = await _db.query(
      _meta,
      where: 'scope = ? AND key = ?',
      whereArgs: [scope.key, 'last_sync'],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final value = int.tryParse(rows.first['value']?.toString() ?? '');
    return value == null
        ? null
        : DateTime.fromMillisecondsSinceEpoch(value);
  }

  Future<void> markSynced([DateTime? at]) async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return;
    await _db.insert(
      _meta,
      {
        'scope': scope.key,
        'key': 'last_sync',
        'value': (at ?? DateTime.now()).millisecondsSinceEpoch.toString(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Supprime les produits désactivés côté serveur (P1.3) de la portée active.
  Future<int> purgeInactive() async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return 0;
    return _db.delete(_table, where: 'scope = ? AND is_active = 0', whereArgs: [scope.key]);
  }

  /// Vide la portée active (déconnexion, changement de compte).
  ///
  /// Les autres portées restent intactes : un compte qui se reconnecte
  /// retrouve son cache, et la file des mouvements en attente n'est pas
  /// touchée.
  Future<void> clear() async {
    final scope = _scope;
    if (scope == null || !scope.isValid) return;
    await _db.delete(_table, where: 'scope = ?', whereArgs: [scope.key]);
    await _db.delete(_meta, where: 'scope = ?', whereArgs: [scope.key]);
  }

  /// Vide toutes les portées. Réservé aux tests et à une remise à zéro
  /// explicite ; ne touche jamais la file des mouvements.
  Future<void> clearAll() async {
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
