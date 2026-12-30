# Lot BL — l’ukrainien sur les deux applications (#132, P1)

Recette du 2026-12-30, branche `qa/30-bl-langue-uk`, base `fe3869bf`.
Dossier : `D:\Codex-Semel\30-bl-langue-uk`.

## Objet

Vérifier, sur les écrans Client et Stock **existants** et en ukrainien :

1. la persistance de la langue entre deux démarrages ;
2. les dates (format court, format daté-heure, date cible d’une offre) ;
3. les quantités (unités, lignes « × n », compteurs, interpolation) ;
4. les erreurs (message serveur, refus d’accès, erreur de chargement) ;
5. l’interpolation `{count}` / `{minutes}` et l’absence de clé brute.

Périmètre strict : **aucune modification** de `app_strings.dart`, `main.dart`,
des écrans ou d’un autre fichier de l’application. Deux fichiers seulement
sont ajoutés :

| Fichier | Rôle |
|---|---|
| `mobile/test/uk_locale_bl_test.dart` | 15 tests Flutter (données fictives `BL-*`, API doublée) |
| `docs/recette-BL.md` | cette recette et les corrections proposées |

Les corrections ci-dessous sont **proposées** pour intégration centrale : elles
ne sont pas appliquées ici, le lot interdit de toucher aux écrans.

## Ce qui a été exécuté (local, sans appareil)

Le dépôt n’a pas de `.dart_tool/` : les dépendances partagées du poste ont été
réutilisées sans rien réinstaller (`flutter pub get --offline`).

```sh
# Variante Stock (par défaut)
flutter test --no-pub test/uk_locale_bl_test.dart
# Variante Client (le test de recette existant utilise --flavor client ;
# le test Dart équivalent est --dart-define=SEMEL_APP_FLAVOR=client)
flutter test --no-pub --dart-define=SEMEL_APP_FLAVOR=client test/uk_locale_bl_test.dart
```

| Commande | Résultat |
|---|---|
| `flutter test --no-pub test/uk_locale_bl_test.dart` (Stock) | **15 réussis, 0 échec** |
| `flutter test --no-pub --dart-define=SEMEL_APP_FLAVOR=client test/uk_locale_bl_test.dart` (Client) | **8 réussis, 7 ignorés** (scénarios Stock) |
| `flutter test --no-pub test/uk_mobile_recipe_test.dart` (Stock, existant) | 6 réussis, 1 ignoré — non régressé |
| `flutter analyze --no-pub test/uk_locale_bl_test.dart` | aucun problème |

## Matrice des tests

| # | Scénario | Écran / variante | Ce qui est prouvé |
|---|---|---|---|
| 1 | Langue enregistrée relue au démarrage | `SemelStockApp` (les deux) | `savedLocale = uk` relu ; Stock affiche Головна/Запаси, Client affiche Кабінет клієнта/Мої замовлення ; pas de « Se connecter » |
| 2 | Les deux applications ne partagent pas leurs écrans | `SemelStockApp` (les deux) | `StockHome` et `ClientHome` mutuellement exclusifs |
| 3 | Changer la langue persiste et survit à la relance | Stock, Réglages | sélection « Українська » → `savedLocale = uk` → après reconstruction, libellés uk |
| 4 | Quantités en ukrainien | Stock, tableau de bord + Запаси | compteur `12` ; unité `шт.` ; solde `48` ; libellé `Одиниць на складі` |
| 5 | Dates de mouvement et d’inventaire | Stock, accueil | `BL-MVT-01`, date courte `10/12`, `12 шт.` |
| 6 | Erreur serveur lisible et rejouable | Stock, Запаси | `Мережа недоступна` affiché, bouton actualiser présent |
| 7 | Interpolation `{count}` + file rejetée | Stock, Черга | `1 рух(ів) відхилено`, aucun `{count}` brut, code produit affiché |
| 8 | Saisie hors ligne interpolée | Stock, Рух | `Збережено на пристрої. Очікують — 1.` (gabarit `{count}` rempli), aucun `{count}` brut |
| 9 | Refus d’accès magasin | Stock, `WarehouseAccessNotice` | `не ввімкнено доступ до складу` + `Спробувати ще раз` |
| 10 | Quantités et dates d’une commande | Client, `ClientHome` | `BL-CMD-01`, `10/12` |
| 11 | Ligne « × n » et suivi daté | Client, `OrderTrackingScreen` | `Відстеження замовлення`, `Відправлено`, `10.12.2026`, `× 3` |
| 12 | Erreur de chargement des commandes | Client, `ClientHome` | `Мережа недоступна` |
| 13 | Erreur de détail de commande | Client, `orders.byId` | message serveur uk en snackbar |
| 14 | Parcours de commande en ukrainien | Client, `OrderFlowScreen` | `Нове замовлення`, `Далі (1 позицій)`, `Підсумок`, `× 3`, `Підтвердити замовлення` |
| 15 | Aucune clé brute à l’écran | Client | `orderTimeline`, `navStock`, `{count}` absents |

Écran étroit : les tests posent une vue 360 × 740 et vérifient
`tester.takeException() == null` (aucun débordement de mise en page).

## Corrections exactes proposées (non appliquées)

Ces points sont des écarts observés à la lecture du code ; le lot BL ne les
corrige pas (interdiction de modifier les écrans). Chaque correction est
donnée par fichier, pour une intégration centrale.

### 1. `mobile/lib/main.dart` — dates sans année (Stock et Client)

`_date()` (ligne 3701) ne renvoie que `jj/mm`. Sur l’accueil Stock
(`_movementTile`, ligne 3330) et sur la fiche de solde (`_balanceTile`, ligne
3449), la date affichée n’a pas d’année. Côté Client, le sous-titre de la
carte commande (ligne 4801) et le sous-titre de la carte dossier (ligne 4776)
ont le même défaut. Un mouvement du 10/12/2025 et du 10/12/2026 se lit pareil.

Correction proposée :

```dart
String _date(dynamic v) {
  if (v == null) return '';
  try {
    final d = DateTime.parse(v.toString()).toLocal();
    return '${d.day.toString().padLeft(2, '0')}/'
        '${d.month.toString().padLeft(2, '0')}/${d.year}';
  } catch (_) {
    return '';
  }
}
```

Le test BL 5 et le test BL 10 seraient alors à mettre à jour (`10/12` →
`10/12/2026`).

### 2. `mobile/lib/main.dart` — statut de commande non traduit

Ligne 4801 : `'${s['orderStatus']}: ${s[order['status']?.toString() ?? '']} · …'`
affiche le code serveur (`shipped`) au lieu du libellé ukrainien. La clé
existe dans `app_strings.dart` (`shipped` → `Відправлено`), mais le code ne la
consulte pas. Même défaut ligne 4289 (`_openOrder`, détail de commande) et
ligne 4384 (repli quand `events` est vide). Le libellé correct existe aussi
dans `portalStrings(...)['order_<statut>']` (`client_dossiers.dart`).

Correction proposée (ligne 4800-4802) :

```dart
// actuel
subtitle: Text(
  '${s['orderStatus']}: ${s[order['status']?.toString() ?? '']} · ${_date(order['createdAt'])}',
),

// remplacement (le libellé uk existe dans AppStrings : s[status])
final status = order['status']?.toString() ?? '';
subtitle: Text(
  '${s['orderStatus']}: ${s[status] ?? status} · ${_date(order['createdAt'])}',
),
```

et le même remplacement aux lignes 4289 et 4384 (événements de la
chronologie) :

```dart
// ligne 4289 (détail de commande, _openOrder)
final status = detail['status']?.toString() ?? '';
Text('${s['orderStatus']}: ${s[status] ?? status}', style: const TextStyle(color: _muted)),

// ligne 4384 (événements) et ligne 4378 (titre de l'événement)
final eventStatus = event['status']?.toString() ?? '';
title: Text('${s[eventStatus] ?? eventStatus}'),
```

Le test BL 11 vérifie aujourd'hui `Відправлено` dans `OrderTrackingScreen`
(`client/order_flow.dart`, qui utilise déjà `s[...]`), pas dans `_openOrder` :
la correction ci-dessus aligne le détail de commande de `main.dart` sur ce
comportement.

### 3. `mobile/lib/client_dossiers.dart` — date cible d’une offre non formatée

Deux endroits affichent la date brute ISO (`2027-01-15`) au lieu du format
`jj/mm/aaaa` utilisé partout ailleurs dans le dossier (`_fmtDate`, ligne 247) :

- ligne 556 : `'${c['validity']} ${offer['validUntil'] ?? '—'}'` (offre
  courante) ;
- ligne 1197 : `'\n${c['validity']} ${offer['validUntil']}'` (offres
  précédentes).

Correction proposée :

```dart
// ligne 556
'${c['validity']} ${offer['validUntil'] != null ? _fmtDate(offer['validUntil']) : '—'}'
// ligne 1197
'\n${c['validity']} ${_fmtDate(offer['validUntil'])}'
```

Les dates de la fiche dossier restent en `jj/mm/aaaa` : format commun aux
quatre langues, donc identique en français et en ukrainien. Aucun changement
n’est demandé pour ce format (le test BL 11 le vérifie : `10.12.2026` vient de
`order_flow.dart`, format « point » déjà en place et identique en uk).

### 4. `mobile/lib/client/order_flow.dart` — date du suivi en heure locale

`_date()` (ligne 35) formate la date d’un événement sans `.toLocal()`, alors
que `_fmtDateTime` de `client_dossiers.dart` le fait. Sur un appareil en
UTC+3, un événement `2026-12-10T23:30:00Z` s’affiche `10.12.2026 23:30` au lieu
de `11.12.2026 02:30`. Correction proposée :

```dart
final parsed = DateTime.tryParse(v.toString())?.toLocal();
```

Le test BL 11 reste vert (l’événement fictif est à 09:00Z, soit 12:00 à
Istanbul).

### 5. `mobile/lib/activity.dart` — date brute dans le panneau d’activité

Ligne 242 :
`DateTime.parse(r['at'] as String).toLocal().toString().split('.').first`
affiche `2026-12-10 12:00:00` (format anglais, non traduit) sur les deux
applications. Correction proposée : helper local au format de l’application
(`jj/mm/aaaa hh:mm`) :

```dart
String _activityDate(String at) {
  final d = DateTime.tryParse(at)?.toLocal();
  if (d == null) return at;
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(d.day)}/${two(d.month)}/${d.year} ${two(d.hour)}:${two(d.minute)}';
}
```

### 6. `mobile/lib/client_inbox.dart` — même format brut

Ligne 316 : `parsed.toLocal().toString().split('.').first` (même défaut que
point 5, boîte de notifications client). Même helper que ci-dessus.

## Limites

- Les tests tournent avec une API **doublée** (`_BlApi`) : aucun appel réseau,
  aucune donnée réelle, aucun envoi. Les montants, dates et quantités sont
  fictifs (`BL-*`).
- Aucun appareil ni émulateur : le rendu réel à 360 px (police système
  ukrainienne, clavier, coupure réseau physique) reste à vérifier sur appareil,
  comme indiqué dans `docs/recette-132-mobile.md`.
- Le format des montants n’est pas couvert ici : l’application affiche
  `25.00 EUR` sans séparateur de milliers ni locale ; c’est identique dans
  toutes les langues (déjà signalé comme limite dans la recette existante).
- Les tests de la variante Stock sont ignorés (`~`) quand on lance la variante
  Client, et inversement, comme dans `uk_mobile_recipe_test.dart`.
- Le contrôle statique a été relancé sans écrire de fichier suivi
  (`node scripts/qa-uk-parity.mjs`, sortie console uniquement) :
  **Stock (Flutter) 0 écart, Client (Flutter) 0 écart**, 2 écarts web
  (Vitrine 1, Administration 1) hors périmètre de ce lot. Le rapport
  `docs/qa-132-uk.md` n’a pas été régénéré : il reste la référence du
  2026-12-29.

## Blocages

Aucun. Le dépôt était propre sur `qa/30-bl-langue-uk` (base `fe3869bf`) au
début et à la fin du lot ; aucun travail en cours n’a été trouvé et aucun
doublon de test n’a été créé (`uk_mobile_recipe_test.dart` reste la recette
d’écran étroit, `uk_locale_bl_test.dart` couvre le lot BL).
