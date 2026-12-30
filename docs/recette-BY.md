# Lot BY — écarts uk relevés par la recette BL (#132, P1)

Correctif des six écarts listés dans `docs/recette-BL.md` (§ « Corrections
exactes proposées »), sur la base `caf5e510` (lot BL). Branche
`qa/30-by-ecarts-uk`, dossier `D:\Codex-Semel\30-by-ecarts-uk`.

Contrairement au lot BL, ce lot **modifie les écrans** : c’est son objet.

## Ce qui change, fichier par fichier

| # | Fichier | Écart BL | Correction |
|---|---|---|---|
| 1 | `mobile/lib/main.dart` | `_date()` ne rendait que `jj/mm` (tuiles Stock, cartes Client) | `_date()` rend `jj/mm/aaaa` |
| 2 | `mobile/lib/main.dart` | statut de commande affiché en code serveur (`shipped`) en trois endroits | `_statusLabel(s, status)` → `AppStrings` (`Відправлено`), repli sur le code si la clé est inconnue ; appliqué à la carte commande, au détail `_openOrder` et aux événements de la chronologie |
| 3 | `mobile/lib/client_dossiers.dart` | date cible (`validUntil`) en ISO brut pour l’offre courante et les offres précédentes | `_fmtDate(...)` aux deux endroits ; `_fmtDate` ne convertit plus les dates seules (`2027-01-15`) en fuseau, pour éviter un glissement d’un jour |
| 4 | `mobile/lib/client/order_flow.dart` | `_date()` sans `.toLocal()` | `.toLocal()` ajouté |
| 5 | `mobile/lib/activity.dart` | date ISO brute dans le panneau d’activité | helper `_activityDate` → `jj/mm/aaaa hh:mm` |
| 6 | `mobile/lib/client_inbox.dart` | même format brut dans la boîte de notifications | `_created()` → `jj/mm/aaaa hh:mm` |

Hors liste BL mais du même défaut : la ligne « Date cible » / « Date réalisée »
et l’historique des dates (`previousDate → newDate`) du dossier affichaient
aussi la date ISO ; ils passent par `_fmtDate`.

## Tests

`mobile/test/uk_locale_bl_test.dart` (recette BL) est ajusté et complété :

- `10/12` → `10/12/2026` (tests 5 et 10) ;
- dans le suivi de commande, le code serveur `shipped` ne doit plus
  apparaître (le libellé ukrainien `Відправлено` reste attendu) ;
- **nouveau** test : la date cible d’une offre fictive (`2027-01-15`)
  s’affiche `15/01/2027` dans `ClientDossierScreen`, et `2027-01-15` ne
  apparaît plus. Le double `_BlApi` rend un dossier fictif `BL-DOS-01` avec
  une offre `BL-OFF-01`.

## Vérification

**Non rejouée sur ce poste.** La chaîne Flutter installée
(`C:\Users\hp\Documents\Codex\tools\flutter\bin\flutter.bat`) échoue au
démarrage : `'pwsh' is not recognized…` puis
`Error: Unable to determine engine version...`, aussi bien pour `flutter test`
que pour `dart analyze`. Le code a été relu ligne à ligne, aucune commande
Flutter n’a pu être exécutée.

À lancer sur un poste où la chaîne Flutter fonctionne :

```sh
cd mobile
flutter test --no-pub test/uk_locale_bl_test.dart
flutter test --no-pub --dart-define=SEMEL_APP_FLAVOR=client test/uk_locale_bl_test.dart
flutter analyze --no-pub lib/main.dart lib/client_dossiers.dart lib/activity.dart lib/client_inbox.dart lib/client/order_flow.dart
```

## Limites

- Les montants ne sont pas touchés (limite déjà signalée par BL).
- Le format `jj/mm/aaaa` reste identique dans les six langues, comme demandé
  par BL.
- Aucun test sur appareil : le rendu réel à 360 px reste à faire.
