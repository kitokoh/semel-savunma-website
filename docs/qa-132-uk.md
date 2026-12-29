# Contrôle des libellés ukrainiens · #132

Relevé du 2026-12-29.

Exécuter `node scripts/qa-uk-parity.mjs --out docs/qa-132-uk.md`.

Le contrôle compare le dictionnaire français aux libellés ukrainiens, les objets de traduction web et les tableaux de textes Dart reconnus. Les écarts sont des pistes à examiner. Un contenu provenant d’un autre fichier peut être disponible à l’écran.

| Interface | Écarts à examiner |
|---|---:|
| Vitrine (web) | 394 |
| Administration (web) | 5 |
| Stock (Flutter) | 0 |
| Client (Flutter) | 0 |
| **Total** | **399** |

## Contrôles statiques

- OK — Persistance web de la langue (localStorage) (I18nProvider.tsx)
- OK — Tag de locale ukrainien uk-UA (localeTag())
- OK — Dictionnaire uk present (uk.ts)
- OK — Persistance mobile de la langue (API locale) (main.dart)
- OK — Locale uk dans AppStrings.supportedLocales (app_strings.dart)
- OK — Libelle de langue ukrainien (main.dart)
- OK — Formats web via Intl uk-UA (localeTag())

## Vérifications sur appareil

Les dates, les montants, la persistance après relance et le rendu à 360 px restent à vérifier sur les parcours Client et Stock. Les contrôles statiques indiquent seulement la présence du code correspondant.

## Vitrine (web)

### client/src/components/Activity.tsx

- `ligne 5` — **locale_absente** : uk à vérifier

### client/src/content/inc-translations.ts

393 entrées techniques INC à contrôler pour la locale uk. Vérifier le champ uk et la valeur de repli dans ProductDetail. Ne modifier aucun numéro INC.

## Administration (web)

### client/src/pages/admin/AdminIntegrations.tsx

- `ligne 19` — **locale_absente** : uk à vérifier
- `ligne 38` — **locale_absente** : uk à vérifier

### client/src/pages/admin/ProductionBackupPanel.tsx

- `ligne 4` — **locale_absente** : uk à vérifier

### client/src/pages/admin/ReleaseControlPanel.tsx

- `ligne 6` — **locale_absente** : uk à vérifier

### client/src/pages/admin/StockBulletinPanel.tsx

- `ligne 6` — **locale_absente** : uk à vérifier

## Stock (Flutter)

Aucun écart détecté dans les structures reconnues.

## Client (Flutter)

Aucun écart détecté dans les structures reconnues.

## Limites

- Le script ne traduit pas : il detecte les cles manquantes, les chaines vides, les differences d'interpolation et les valeurs identiques a la reference.
- Les copies inline sans objet a cles de langue (texte libre) ne sont pas couvertes.
- Les captures a 360 px et la recette visuelle restent a faire.
