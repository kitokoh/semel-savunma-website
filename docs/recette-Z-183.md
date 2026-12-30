# Recette #183 — Import des contacts (lot Z, P1)

Branche : `qa/30-z-import-prospection` — dossier `D:/Codex-Semel/30-z-import-prospection`.
Base : `1e369054` (revue #271). Aucun push, aucun déploiement, aucun envoi réel,
aucune donnée réelle : tous les fichiers d'essai sont **fictifs** et construits en
mémoire (adresses en `.invalid`).

## 1. Périmètre vérifié

| # | Contrôle | Où | Résultat |
|---|---|---|---|
| 1 | En-têtes du modèle CSV (`email`, `owner_name`, `interest`, `qualification`) et ligne fictive bloquée | `server/prospect-import-z.test.ts` | conforme |
| 2 | En-têtes du modèle XLSX (classeur construit en mémoire) | idem | conforme |
| 3 | En-têtes français/anglais reconnus par `guessColumns` | idem | conforme |
| 4 | En-tête manquant → correspondance vide, aucun contact inventé | idem | conforme |
| 5 | Deux en-têtes identiques → `DUPLICATE_HEADERS` | idem | conforme |
| 6 | Colonne sans libellé → nom neutre `Colonne N` | idem | conforme |
| 7 | Accents turcs : valeurs `ç ş ğ ı İ ö ü` conservées en CSV et XLSX | idem | conforme |
| 8 | Accents turcs : en-têtes turcs (`E-posta`, `Sahip`, `İlgi Alanı`, `Durum`) non reconnus par `guessColumns` | idem | **écart constaté** (voir §3) |
| 9 | `parseQualification` : `müşteri`, `çıkma`, `aday`, `teklif` | idem | conforme |
| 10 | `parseQualification` : `MÜŞTERİ` (majuscules turques) non reconnu | idem | **écart constaté** (voir §3) |
| 11 | Doublons regroupés, opt-out contradictoire prioritaire (`do_not_contact`) | idem | conforme |
| 12 | Colonne manquante signalée ligne par ligne | idem | conforme |
| 13 | Formules : jamais évaluées, texte conservé, neutralisées dans le rapport CSV | idem | conforme |
| 14 | Consentement absent : qualification `null`, contact classé `prospect` / `new_contact`, non bloqué | idem | conforme |
| 15 | Qualification inconnue écartée (`invalid_email`) | idem | conforme |
| 16 | Limites : taille > 2 Mo, fichier vide, format inconnu, > 5 000 lignes | idem | conforme |
| 17 | Aperçu (lecture + correspondance + validation) : aucune mutation, aucun envoi | idem | conforme |
| 18 | Worker d'envoi désactivé en environnement de test | idem | conforme |
| 19 | `prospection.importContacts` refuse `null`, `user`, `operator` avant toute écriture | idem | conforme |
| 20 | Formulaire d'import : une seule mutation (`importContacts`), sur le clic « Importer » ; aucun bouton d'envoi dans l'onglet | idem | conforme |

## 2. Commandes et résultats

```
./node_modules/.bin/vitest run server/prospect-import-z.test.ts
```

`Test Files 1 passed (1)` — `Tests 27 passed (27)`.

Base de comparaison (avant ajout, même copie de travail) :

```
./node_modules/.bin/vitest run server/prospection-safety.test.ts \
  client/src/pages/admin/prospection-import-template.test.ts
```

`prospection-safety.test.ts` : 5 passed, 1 skipped (`SEMEL_PROSPECT_FIXTURE`).
`prospection-import-template.test.ts` : 2 failed — `ENOENT` sur
`client/public/templates/prospection-import-modele.csv` et `.xlsx`, absents de
cette copie de travail restreinte (le test lit le fichier par `readFileSync`,
alors que l'entrée est bien indexée dans git). Le test du lot Z lit le modèle CSV
par `git show HEAD:…` et construit son XLSX en mémoire : il ne dépend pas de ces
fichiers matérialisés.

## 3. Écarts constatés — corrigés le 2026-10-14 (2e temps)

Les écarts 1 à 3 ci-dessous ont été corrigés dans `client/src/pages/admin/prospection-import.ts`
(commit « fix(prospection): … ») : motifs turcs dans `guessColumns`, `foldLower`
(İ/I → i, point combinant retiré) pour les adresses, et qualifications
reconnues sans égard à la casse via `knownQualification` + `QUALIFICATION_ALIASES`
(müşteri, çıkma/çikma/cikma, aday, prospekt, teklif). Les tests du lot Z
vérifient désormais ces comportements corrigés (28 tests).

Restent ouverts : l'écart 2 côté serveur (`parseQualification` garde son motif
sans drapeau /i : « MÜŞTERİ » y reste null), l'écart 4 (consentement absent non
bloquant) et l'écart 5 (casse du rapport CSV).

### Constats initiaux (avant correction)

1. **En-têtes turcs non devinés.** `guessColumns` ne teste que des motifs
   français/anglais (`mail|courriel`, `propri|owner|nom|…`, `domaine|interest|…`,
   `qualif|statut|…`). Un fichier dont les colonnes sont `E-posta`, `Sahip`,
   `İlgi Alanı`, `Durum` obtient une correspondance entièrement vide ; l'opérateur
   doit choisir chaque colonne à la main dans les listes déroulantes de l'aperçu.
   Avec cette correspondance manuelle, l'import fonctionne (test « correspondance
   choisie à la main »).
2. **Casse turque des qualifications.** `validateRows` compare la valeur au
   `Set` exact `client|in_progress|prospect|do_not_contact` : `Prospekt`,
   `PROSPEKT`, `Client`, `CLIENT` sont écartées (`invalid_email`) alors que
   `parseQualification` (côté serveur) les reconnaît. Le contact est donc perdu à
   l'aperçu, sans message spécifique.
3. **Casse des adresses.** `validateRows` applique `toLowerCase()` : `İBRAHİM@…`
   et `ibrahim@…` deviennent deux adresses distinctes (`i̇brahim@…` avec point
   combinant) et ne sont pas regroupées comme doublon.
4. **Colonne qualification absente.** Sans colonne de qualification, la
   qualification reste `null` et le contact est classé `prospect` / `new_contact`
   non bloqué : l'absence de consentement n'est pas un motif de blocage.
5. **Rapport CSV.** Les e-mails écartés sont écrits en minuscules (`hyperlink`,
   `sum`) : la neutralisation `'` est bien appliquée, mais la casse d'origine
   n'est pas conservée.

## 4. Limites de la recette

- Aucun test d'intégration base : `prospection.importContacts` n'est exercé que
  sur le refus d'accès (rôles non admin). Le chemin d'écriture réel
  (`insert into prospect_contacts`) n'a pas été exécuté — pas de base de test
  dans cette copie.
- Le rendu React de la page d'import n'est pas testé ici : le test existant
  `client/src/pages/admin/AdminProspectionModule.test.tsx` couvre le rendu ; le
  lot Z vérifie la source (une seule mutation, sur le clic) et le refus serveur.
- Les fichiers du modèle (`client/public/templates/…`) ne sont pas matérialisés
  dans cette copie de travail : le CSV est lu via `git show HEAD:…`, le XLSX du
  modèle n'est pas vérifié (seul un classeur équivalent construit en mémoire
  l'est).
- Le worker d'envoi (`prospection-worker.ts`) n'est vérifié que par
  `prospectionWorkerEnabled()` en environnement de test ; aucun envoi réel n'est
  possible ici (transport espion, base nulle).

## 5. Outils manquants / blocages

- `node_modules` absent du dossier : un lien vers le `node_modules` existant de
  `C:/Users/hp/semel-savunma-website` a été créé pour exécuter vitest (lien
  ignoré par git, non commité). Sans ce lien, les tests ne peuvent pas tourner.
- La copie de travail est restreinte (`sparse-checkout`) : `client/public/` n'est
  pas présent, d'où l'échec préexistant de
  `client/src/pages/admin/prospection-import-template.test.ts`.
- Aucun accès base, aucun secret, aucun déploiement, aucun push.

## Complément de la revue d’intégration

Le serveur et l’aperçu partagent maintenant la même interprétation de MÜŞTERİ
et ÇIKMA. Une casse ambiguë dans deux adresses turques entraîne une suspension
du contact pour vérification. La normalisation des intitulés de colonnes ne
réécrit pas le destinataire en ASCII. Aucune campagne n’est lancée par le test.

## 6. Deuxième passe — lot AM (branche `qa/30-am-import-guide`, base `dbfa9194`)

Contrôles **exécutés** (vitest, données fictives en `.invalid`, aucun envoi, aucune
écriture serveur) :

| Contrôle | Fichier / test | Résultat |
|---|---|---|
| CSV et XLSX en français, anglais et turc : mêmes en-têtes, même aperçu, mêmes motifs, même rapport pour les deux formats | `client/src/pages/admin/prospection-import-ui.test.tsx` (§ lecture CSV et XLSX) | conforme |
| En-têtes turcs reconnus (`E-posta`, `Sahip`, `İlgi Alanı`, `Durum`) | idem | conforme |
| Doublon regroupé, opt-out contradictoire prioritaire (`conflicting_qualification`), ligne invalide écartée, qualification absente tolérée (`null`) | idem | conforme |
| Casse turque `İ/I` fusionnée à l'aperçu, `MÜŞTERİ` → `do_not_contact`, `ÇIKMA` → bloqué, `aday` → `prospect` | idem | conforme |
| CSV `;` + BOM + ligne `sep=` (exports Excel) | idem | conforme |
| Colonne e-mail absente : correspondance vide, aucun contact inventé, message dédié (`noEmailColumn`) | idem + `AdminProspectionModule.tsx` | conforme |
| Colonne qualification absente : contacts conservés sans qualification | idem | conforme |
| Fichier invalide : vide, > 2 Mo, format inconnu, XLSX corrompu, CSV mal formé, en-têtes dupliqués, > 5 000 lignes — un code par refus (`INVALID_FILE_SIZE`, `INVALID_FORMAT`, `INVALID_XLSX`, `INVALID_CSV`, `DUPLICATE_HEADERS`, `IMPORT_LIMIT`) et un message traduit dans les 6 locales | `prospection-import-ui.test.tsx` + `prospection-import-view.ts` (`importErrorKey`) | conforme |
| Aperçu : décocher une ligne retire ses contacts et conserve les numéros de ligne du fichier (`selectRows` / `lineOf`) ; tout décocher → zéro contact, rien à importer | idem | conforme |
| Annulation : `cancelImport()` efface aperçu, correspondance et résultat sans mutation ; aucun `importContacts` appelé | `AdminProspectionModule.tsx` (source) + `server/prospect-import-z.test.ts` | conforme (vérifié par lecture de source) |
| Résumé : lignes cochées, invalides, doublons, qualifiés (`summarizeImport`) ; compteurs serveur `imported`/`duplicates`/`blocked` fusionnés (`mergeImportResult`) | `prospection-import-view.ts` + test | conforme |
| Rapport téléchargeable : CSV RFC 4180 complet, formules neutralisées (`'`), nom horodaté `prospection-rapport-import-YYYYMMDD-HHmm.csv` | `buildImportReportCsv`, `importReportFileName` + test | conforme |
| Libellés d'écart traduits (fr, en, tr) | `describeImportIssue` + test | conforme |
| Une seule mutation (`importContacts.mutate`) dans tout le module, sur le clic « Importer » ; aucun `sendApproved`, `generateDrafts`, `approve` dans l'onglet import | `server/prospect-import-z.test.ts` | conforme |
| Page rendue sans erreur en SSR (fr, en, tr et autres locales) | `client/src/pages/admin/AdminProspectionModule.test.tsx` | conforme |

Commandes :

```
./node_modules/.bin/tsc --noEmit                       # propre
./node_modules/.bin/vitest run \
  server/prospect-import-z.test.ts \
  client/src/pages/admin/prospection-import-template.test.ts \
  client/src/pages/admin/prospection-import-ui.test.tsx \
  client/src/pages/admin/AdminProspectionModule.test.tsx \
  server/prospection-safety.test.ts server/prospection.test.ts
# 6 fichiers, 63 passed | 1 skipped (64)
```

Contrôles **simulés** (à refaire à la main dans un navigateur) :

- **Largeurs 360 px et 1440 px** : aucun navigateur ni jsdom n'est disponible dans
  cette copie (environnement vitest `node`, rendu par `renderToStaticMarkup`). Le
  bloc d'import est écrit pour les deux largeurs — conteneur `max-w-5xl`, grille de
  correspondance `sm:grid-cols-2 lg:grid-cols-4`, tableau d'aperçu dans un
  conteneur `overflow-auto` avec `min-w-[36rem]`, boutons en `flex-wrap` — mais
  **aucune capture réelle** n'a été prise. Les contrôles 360/1440 px restent donc
  à exécuter à la main.
- **Interaction réelle** (clic « Importer », case à cocher, sélecteur de fichier,
  téléchargement du rapport) : vérifiée par la source et par tests purs, pas par
  un clic en navigateur. Un montage React 19 avec DOM simulé a été tenté puis
  abandonné (le DOM de la page d'admin dépend de hooks d'authentification et de
  tRPC non disponibles hors navigateur).
- **Chemin d'écriture serveur** (`insert into prospect_contacts`) : non exécuté,
  aucune base de test dans cette copie ; les qualifications serveur
  (`shared/prospect-qualification.ts`, `server/prospection.ts`) n'ont pas été
  modifiées.

Limites restantes : `parseQualification` côté serveur garde son motif sans
drapeau `/i` (`MÜŞTERİ` y reste `null`) — non corrigé ici pour ne pas toucher aux
qualifications serveur ; la casse d'origine des adresses écartées dans le rapport
CSV reste en minuscules ; l'absence de consentement n'est pas bloquante.
