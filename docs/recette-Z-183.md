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
