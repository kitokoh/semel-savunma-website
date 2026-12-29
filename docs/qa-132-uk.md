# Parite ukrainienne — issue #132

Date de controle : 2026-12-29

Methode : script `scripts/qa-uk-parity.mjs` (lecture seule). Il compare les cles et les interpolations `{nom}` entre la reference (fr/en/tr) et `uk` dans :
- le dictionnaire web (`client/src/i18n/dictionary.ts`, `client/src/i18n/uk.ts`) ;
- les objets `COPY` / maps de libelles dans les composants web (TS/TSX) ;
- les maps de chaines Dart (`mobile/lib/**/*.dart`).

## Synthese

| Interface | Ecarts detectes |
|---|---:|
| Vitrine (web) | 0 |
| Administration (web) | 0 |
| Stock (Flutter) | 0 |
| Client (Flutter) | 0 |
| **Total** | **0** |

## Controles statiques

- OK — Persistance web de la langue (localStorage) (I18nProvider.tsx)
- OK — Tag de locale ukrainien uk-UA (localeTag())
- OK — Dictionnaire uk present (uk.ts)
- OK — Persistance mobile de la langue (API locale) (main.dart)
- OK — Locale uk dans AppStrings.supportedLocales (app_strings.dart)
- OK — Libelle de langue ukrainien (main.dart)
- OK — Formats web via Intl uk-UA (localeTag())

## Formats, persistance et captures

- Dates et montants web : la locale `uk` est mappee sur `uk-UA` (voir `I18nProvider.localeTag`), donc `Intl` formate selon uk-UA. Verifie manuellement les ecrans sensibles (commandes, devis, factures).
- Mobile : les formats de date sont fixes (jj/mm/aaaa) et les montants sont affiches tels quels ; pas de `NumberFormat`/`DateFormat` localise. A verifier si une mise en forme locale est souhaitee.
- Persistance de la langue : web via `localStorage` ; mobile via preference locale `locale` (API). Les deux conservent `uk`.
- Captures anonymisees a 360 px : non realisees dans cette tache (pas de navigateur pilote). A faire manuellement sur vitrine, administration, Stock et Client.

## Vitrine (web)

Aucun ecart detecte.

## Administration (web)

Aucun ecart detecte.

## Stock (Flutter)

Aucun ecart detecte.

## Client (Flutter)

Aucun ecart detecte.

## Limites

- Le script ne traduit pas : il detecte les cles manquantes, les chaines vides, les differences d'interpolation et les valeurs identiques a la reference.
- Les copies inline sans objet a cles de langue (texte libre) ne sont pas couvertes.
- Les captures a 360 px et la recette visuelle restent a faire.
