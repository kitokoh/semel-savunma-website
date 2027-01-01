# Recette EC — traductions ukrainiennes du catalogue (#132, #156)

Lot EC · P1 · branche `lot/ec-catalogue-uk` · base `854f791e95d6f93a56f92c452f37d391be87e2c5`.

Contrôle **hors ligne**, sur un petit export produit **sans données client**.
Aucune base, aucun réseau, aucun envoi, aucune écriture dans le catalogue.
Le script ne traduit rien : il classe les valeurs et signale des incohérences.

## Ce qui a été livré

| Fichier | Rôle |
|---|---|
| `scripts/qa-uk-ec.mjs` | contrôle hors ligne d'un export produit (lecture seule) |
| `scripts/qa-uk-ec.test.mjs` | 12 cas, données fictives, `node --test` |
| `docs/recette-ec.md` | cette fiche |

Aucun autre fichier n'est modifié : ni le catalogue, ni `shared/`, ni `server/`,
ni les dictionnaires, ni les accès par rôle.

## Commandes

```sh
node scripts/qa-uk-ec.mjs --export <export.json> --out docs/qualite-uk --date AAAA-MM-JJ
node --test scripts/qa-uk-ec.test.mjs
```

`--check` fait échouer la commande (code 1) dès qu'une correction est proposée.
`--limit N` borne le nombre de lignes du fichier de corrections (20 par défaut).

## Format de l'export attendu

Un tableau JSON de fiches, ou un objet `{ "items": [ ... ] }`. Seules les
colonnes publiques sont lues :

```
code, stock_code, nsn, part_number, category, platform, active, image_key,
name_tr, name_fr, name_en, name_ar, name_ru, name_uk,
spec_tr, spec_fr, spec_en, spec_ar, spec_ru, spec_uk
```

Toute autre colonne (e-mail, téléphone, nom de client, prix d'achat…) est
ignorée et comptée dans `colonnes_ignorees` ; elle n'est jamais recopiée dans
les sorties. Le fichier d'export n'est jamais modifié.

Exemple minimal (fiches fictives, à ne pas confondre avec le catalogue) :

```json
{ "items": [
  { "code": "FICT-0001", "name_uk": "Фільтр паливний", "name_en": "Fuel filter", "name_ru": "Фильтр топливный" },
  { "code": "FICT-0002", "name_uk": "", "name_en": "Gasket", "name_ru": "Прокладка" }
] }
```

## Ce que le contrôle distingue

| Catégorie | Signification | Exemple fictif |
|---|---|---|
| `libelle_uk` | véritable libellé ukrainien | « Фільтр паливний » |
| `repli_ru` | texte russe dans la colonne uk | « Фильтр топливный » |
| `repli_autre` | anglais, turc ou arabe dans la colonne uk | « Fuel filter », « DİŞLİ, DÜZ », « فاصل » |
| `code_piece` | référence ou code de pièce, pas un libellé | « 12713754 », « P/N 12713754 », « 2520-01-067-8933 » |
| `vide` | colonne vide ou espaces | `""` |
| `ambigu` | cyrillique sans marqueur décisif | relecture humaine demandée |

Les exceptions de références industrielles sont explicites : NSN sur 13 chiffres
ou en groupes `2520-01-067-8933`, P/N préfixé `P/N …` ou `PN …`, suites de
chiffres, codes alphanumériques avec au moins un chiffre et sans mot alphabétique
long (« MS 21904-4 », « 10001-2638710 »). Un libellé cyrillique contenant un
chiffre (« Болт М10 ») reste un libellé : la règle « aucune lettre » ne
s'applique qu'aux écritures sans lettre, et le test de code n'est évalué que
sur une valeur latine.

Le repli affiché reprend la chaîne documentée par `pickLocalized`
(`client/src/i18n/I18nProvider.tsx`) pour la locale uk : `en → ru → tr → ar`.

## Incohérences relevées

| Type | Déclencheur |
|---|---|
| `nom_uk_vide`, `description_uk_vide` | colonne uk vide |
| `nom_uk_en_russe`, `description_uk_en_russe` | colonne uk en russe |
| `nom_uk_repli_autre_langue`, `description_uk_repli_autre_langue` | anglais, turc ou arabe dans la colonne uk |
| `nom_uk_code_piece`, `description_uk_code_piece` | référence recopiée dans un libellé |
| `nom_uk_egal_reference` | le nom affiché se réduit à la référence |
| `nom_uk_ambigu`, `description_uk_ambigu` | écriture non tranchée |
| `colonne_uk_copie_xx` | valeur uk identique à la colonne d'une autre langue |
| `description_uk_dupliquee` | description identique sur plusieurs fiches (texte généré) |
| `nom_uk_trop_long`, `description_uk_trop_longue` | longueur anormale (garde-fou) |

## Sorties

`--out <dossier>` écrit deux fichiers Markdown, sans contenu de fiche :

- `synthese-uk-<date>.md` — comptages par catégorie, replis, incohérences ;
- `corrections-uk-<date>.md` — exemple de corrections justifiées, fiches
  anonymisées `F0001…`.

Les fiches sont anonymisées : aucun NSN, P/N, code ou libellé réel n'est recopié
dans les sorties. Une correction n'est proposée que si elle est déduite de la
fiche elle-même (référence, repli documenté). Aucune traduction n'est inventée ;
une valeur douteuse reste signalée et non corrigée.

## Exemple de correction justifiée (anonymisé)

| Fiche | Champ | Constat | Proposition | Confiance |
|---|---|---|---|---|
| F0004 | name_uk | colonne uk vide | saisir le libellé ukrainien validé ; la fiche reste en repli `en` | haute |
| F0005 | name_uk | colonne uk = référence de pièce | conserver la référence telle quelle, compléter le libellé depuis la fiche source | haute |
| F0003 | name_uk | colonne uk en russe | saisir le libellé ukrainien validé | moyenne |

## Tests exécutés

```sh
node --test scripts/qa-uk-ec.test.mjs
```

12 cas, 12 succès, 0 échec, 0 ignoré (données fictives, aucun service simulé
n'est requis) :

1. séparation libellé uk / repli russe / vide / code de pièce ;
2. libellé ukrainien contenant un chiffre ;
3. exceptions de références industrielles (9 formes) ;
4. un libellé en clair n'est pas une référence ;
5. classement par fiche et comptages ;
6. incohérences visibles dans la recherche ;
7. chaîne de repli documentée ;
8. export non modifié, champs hors liste blanche ignorés ;
9. synthèse et corrections sans NSN ni libellé réel ;
10. aucune correction inventée pour un libellé ukrainien valide ;
11. export vide sans correction ni erreur ;
12. tableau ou objet `{ items }` acceptés à l'identique.

Vérifié aussi à la main sur un export fictif de 8 fiches :
`node scripts/qa-uk-ec.mjs --export <fichier> --out docs/qualite-uk --date 2026-12-31`
→ 8 fiches lues, 3 libellés uk réels, 17 incohérences, 4 corrections proposées,
sorties sans donnée réelle.

## Non exécuté ici

- `pnpm test` / `vitest` et `pnpm typecheck` : dépendances absentes du dossier
  (worktree sans `node_modules`), et la consigne interdit toute installation et
  toute compilation. Les tests livrés sont des tests `node --test` sans
  dépendance ; le raccordement au PM se limite à lancer la commande ci-dessus.
- Recette lourde (base, e2e, Docker) : centralisée, non lancée ici.
- Recette visuelle et clavier (360 px, 1440 px) : hors de ce contrôle hors ligne.
  Elle reste à faire sur le parcours ukrainien, y compris la navigation au
  clavier dans la recherche globale.

## Limites

- Une valeur cyrillique sans marqueur décisif reste `ambigu` : elle demande une
  relecture humaine.
- La détection d'anglais repose sur une liste de mots-outils et de racines :
  un libellé anglais très court peut être classé `repli_autre` à juste titre ou
  passer `ambigu`.
- Les descriptions générées par `describeProduct` sont repérées par empreinte
  (même texte sur plusieurs fiches) ; une fiche unique dont la description est
  générée n'est pas distinguable d'une description saisie.
- Le contrôle ne porte que sur les colonnes publiques listées ci-dessus.

## Raccordement demandé au PM

Aucun fichier commun n'est requis par ce lot. Si le PM veut un jour intégrer
le contrôle dans une routine ou un script de recette, il suffit d'appeler
`node scripts/qa-uk-ec.mjs` sur l'export produit et de joindre les deux
Markdown de sortie ; aucune modification de `package.json`, `shared/` ou
`server/` n'est nécessaire.
