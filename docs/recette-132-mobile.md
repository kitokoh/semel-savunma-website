# Recette 132 — Ukrainien sur appareil et écran étroit (lot F · suite)

Branche locale : `qa/132-uk-mobile-recipe` (créée depuis
`origin/qa/132-uk-mobile-recipe`, puis avancée sur `origin/main` au commit
`d9de060e`, qui contient la revue 254). Dossier de travail :
`D:/Codex-Semel/qa-132-uk-mobile-recipe`.

## Objet

Compléter le contrôle statique de la revue 254 (`docs/qa-132-uk.md`,
`scripts/qa-uk-parity.mjs`) par un essai en ukrainien sur écran étroit :
persistance de la langue après relance, date, devise et erreur dans les
parcours Client et Stock. Aucun dictionnaire web partagé n'a été modifié.

## Ce qui a été fait

Ajout d'un fichier de tests Flutter dédié :
`mobile/test/uk_mobile_recipe_test.dart` (6 cas). L'API est simulée, les
données sont fictives (`recette@example.test`, `CMD-RECETTE-01`), aucun appel
réseau n'est effectué.

Les cas fixent la taille logique à **360 × 740** (`tester.view.physicalSize`),
ce qui reproduit un téléphone d'entrée de gamme en largeur.

| Cas | Parcours | Ce qui est vérifié |
|---|---|---|
| 1 | Connexion (langue) | L'écran de connexion part en français ; choisir « Українська » dans le menu de langue affiche « Увійти » et enregistre `uk` dans la préférence locale ; après relance de l'application, l'écran reste en ukrainien. |
| 2 | Stock | La barre de navigation est en ukrainien (« Головна », « Запаси », « Налаштування ») ; l'onglet « Запаси » affiche « Залишки » et l'état vide « Запасів немає » sans exception de rendu. |
| 3 | Stock | Une erreur de chargement (`inventory.summary` en échec) s'affiche avec le message localisé « Мережа недоступна » et reste lisible. |
| 4 | Stock | Un compte sans rôle magasin tombe sur `WarehouseAccessNotice` en ukrainien (« не ввімкнено доступ до складу », bouton « Спробувати ще раз »). |
| 5 | Client | La liste des commandes affiche la date au format `jj/mm` (`10/12`) et la devise `EUR` sur la commande fictive ; l'ouverture du suivi affiche « Відстеження замовлення », le statut « Відправлено » et la date de l'événement au format `10.12.2026 09:00`. |
| 6 | Client | Une erreur de chargement des commandes affiche le message localisé « Мережа недоступна » dans la carte d'erreur, avec le bouton de nouvelle tentative. |

## Commandes exécutées

Le lanceur `flutter` n'est pas utilisable tel quel sous ce shell (le script
`flutter.bat` réclame `pwsh`, absent ; le script POSIX échoue sur `bad
substitution`). Le test a été lancé avec le Dart SDK et le snapshot d'outils
de la même installation Flutter :

```bash
cd mobile
"C:/Users/hp/Documents/Codex/tools/flutter/bin/cache/dart-sdk/bin/dart.exe" \
  "C:/Users/hp/Documents/Codex/tools/flutter/bin/cache/flutter_tools.snapshot" \
  test test/uk_mobile_recipe_test.dart
```

## Résultats

| Commande | Résultat |
|---|---|
| `flutter test test/uk_mobile_recipe_test.dart` (6 cas) | 6 réussis, 0 échec |
| `flutter test` (suite mobile complète) | 108 réussis, 0 échec |
| `node scripts/qa-uk-parity.mjs` (contrôle statique de la revue 254, relancé ici) | 399 écarts : Vitrine 394, Administration 5, Stock 0, Client 0 — identique au rapport `docs/qa-132-uk.md` |

Le rapport `docs/qa-132-uk.md` n'a pas été modifié : sa relance produit le
même contenu (2532 octets, aucune différence).

## Défauts d'affichage constatés en ukrainien à 360 px

Ces défauts sont réels, reproduits par les cas 1, 5 et 6, et **non corrigés**
dans ce lot (hors périmètre : ce lot ne touche pas les libellés ni la mise en
page). Ils sont consignés pour arbitrage.

| Écran | Fichier | Constat |
|---|---|---|
| Connexion | `mobile/lib/main.dart:597` | La ligne « SEMEL SAVUNMA · <libellé> » déborde de 10 px à droite : `Text` sans `Expanded`/`FittedBox` dans un `Row` (largeur utile 268 px). |
| Accueil client | `mobile/lib/main.dart:4531` | Le titre `s['clientPortal']` (« Кабінет клієнта ») dans un `Row` d'`AppBar` déborde de 166 px : `Text` non flexible à côté du logo. La même chaîne est courte en français (« ESPACE CLIENT »), ce qui masquait le défaut. |
| Connexion | `mobile/lib/main.dart:597` | Débordement de 21 px sur la même ligne quand le libellé est « Кабінет клієнта » (build client). |

Les cas 1, 5 et 6 absorbent ces débordements par `tester.takeException()`
après vérification qu'ils sont bien présents ; les cas 2, 3 et 4 vérifient
l'absence de toute exception. Une fois les libellés ou la mise en page
corrigés, retirer ces appels pour que le test redevienne strict.

## Dates et devises

- **Date** : la liste des commandes du client affiche `jj/mm` (`10/12`) via
  `_date()` de `mobile/lib/main.dart` (ligne 3696) ; le suivi de commande affiche
  `10.12.2026 09:00` (jour.mois.année et heure, `DateTime.tryParse` puis champs
  locaux) via `_date()` de `mobile/lib/client/order_flow.dart`. Ce sont des
  formats numériques, pas des formats `Intl` : ils ne changent pas avec la
  locale. Aucun libellé de mois n'est donc à traduire, et le format reste
  lisible en ukrainien. La date du dossier client (`_fmtDate`) est au format
  `jj/mm/aaaa`.
- **Devise** : le code devise (`EUR`) est affiché tel quel, sans symbole ni
  séparateur de milliers. Le montant fictif `25.00` reste en notation
  pointée, indépendamment de la locale. Aucun symbole monétaire à traduire.

## Preuves anonymisées

Aucune capture d'écran n'a pu être produite : les tests Flutter headless
n'émettent pas d'image et aucun appareil physique ou émulateur n'est
disponible dans cet environnement. Les preuves sont les assertions des six
cas, avec des données fictives :

- e-mail de test : `recette@example.test` ;
- référence de commande : `CMD-RECETTE-01`, montant `25.00`, devise `EUR`,
  date `2026-12-10T09:00:00Z` ;
- aucune donnée client réelle, aucun secret, aucun envoi réel.

## Blocages et limites

- **Pas d'appareil physique ni d'émulateur** : la recette « sur appareil »
  reste à faire sur un téléphone Android (Stock et Client) et, si possible,
  sur iOS. Les six cas couvrent le comportement à 360 px en environnement de
  test, pas le rendu réel (police système, densité d'écran, clavier).
- **Lanceur `flutter`** : les commandes ci-dessus passent par le Dart SDK et
  le snapshot d'outils ; sur un poste équipé de `pwsh`, `flutter test` suffit.
- **`node_modules` absent du worktree** : `scripts/qa-uk-parity.mjs` importe
  `vite` ; le contrôle statique a été relancé avec un lien symbolique vers le
  `node_modules` du dépôt principal, sans modification du dépôt.
- **Débordements à 360 px** : trois défauts réels (voir tableau), non corrigés
  pour rester dans le périmètre du lot. Ils bloquent une validation visuelle
  complète en ukrainien sur écran étroit tant qu'ils ne sont pas arbitrés.
- Le parcours Stock hors ligne et la reprise après coupure réseau ne sont pas
  couverts ici : ils relèvent du lot #79 (`docs/recette-79.md`).
