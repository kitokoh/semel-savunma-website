# Recette AX · Relire les PDF export · #200 · P1

Lot AX · #200 · P1 · dossier `D:\Codex-Semel\30-ax-preuves-documents` ·
branche `qa/30-ax-preuves-documents` · base `cfa5231e`.

Relecture du rendu réel des trois PDF d'export — **proforma**, **facture
commerciale**, **liste de colisage** — dans **quatre langues** (TR, EN, FR, AR),
sur une commande **fictive** de 27 lignes, avec **deux vendeurs fictifs** et
deux signataires distincts. Le moteur n'est pas modifié : on constate ce qu'il
imprime. Données fictives uniquement (`@exemple.invalid`, sociétés « FICTIVE »,
montants inventés, aplats JPEG générés localement). **Aucun cachet réel**,
aucun envoi, aucun accès base ni production, aucun PDF dans Git.

## 1. Périmètre et fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `server/services/trade-render-ax.test.ts` | 26 contrôles (rendu réel + texte relu du PDF), aperçus écrits hors dépôt |
| `docs/recette-AX.md` | cette fiche |

**Suivi (2e commit du lot)** : la pagination a été corrigée dans
`server/services/invoice-pdf.ts` (en-tête réduit sur les pages de continuation,
tableau qui ne coupe plus une ligne, `reserve()` qui évite d'empiler une page
vide). Constats §5.2 et §5.3 ci-dessous **levés** : les totaux suivent la 27e
ligne sur la page 3, la page 4 ne porte plus que les panneaux et le signataire.
Voir §8.

Aucun service, aucun schéma, aucun fichier partagé n'est modifié (hors la
correction de pagination du §8).
Fichiers lus (non modifiés) : `server/services/invoice-pdf.ts`,
`server/services/packing-list.ts`, `server/services/trade-profile.ts`,
`server/services/commercial-flow.ts`, `shared/documentCopy.ts`,
`server/services/email-i18n.ts`, `docs/recette-AS-200.md`.

Aperçus fictifs générés par le test, hors dépôt (jamais dans Git) :
`D:\Codex-Semel\output\AX\` — 26 PDF (`proforma-{tr,en,fr,ar}.pdf`,
`commercial-invoice-*.pdf`, `packing-list-*.pdf`, les mêmes pour le vendeur 2,
et deux variantes sans cachet / sans marque).

## 2. Jeu de données fictif

- **Vendeur 1** : `FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.`, Konya,
  Türkiye, IBAN `TR00 … 0001`, SWIFT `FICTXXXX`.
- **Vendeur 2** : `FICTIVE MACHINES ET COMPOSANTS MARITIMES LTD. ŞTİ.`, Izmir,
  Türkiye, IBAN `TR00 … 0002`, SWIFT `FICTYYYY`.
- **Acheteur** : `SOCIÉTÉ FICTIVE DE DISTRIBUTION ET DE MAINTENANCE
  INDUSTRIELLE SARL`, Alger, Algérie.
- **Lignes** : 27 lignes, codes `AX-FIC-000x-NN`, désignations longues sur deux
  lignes, quantités 1 à 7, prix unitaires à deux décimales, échéance
  `2027-01-15`, total quantité **111**.
- **Totaux** : sous-total **333958.96**, transport **1250.00**, taxe `0.00`
  (proforma) ou `123.45` (facture commerciale), total **335208.96** (proforma)
  / **335332.41** (facture), devise `EUR`.
- **Signataires** : A (émetteur ; cachet coupé sur la proforma, tout coupé sur
  le colisage) et B (responsable ADV ; signature + cachet sur la facture
  commerciale uniquement). Marques = aplats JPEG gris, jamais un vrai cachet.
- **Colisage** : 6 colis, brut `184.500 kg`, net `161.000 kg`,
  `180 × 90 × 75 cm`, transporteur fictif, suivi `AX-TR-0000`.

## 3. Ce qui est vérifié

### 3.1 En-tête répété, dernière ligne, pagination

| Document | Pages (27 lignes) | Lignes par page | Dernière page |
| --- | --- | --- | --- |
| Proforma `PF-AX-2026-0001` | **4** | 7 / 11 / 9 | totaux + panneaux + signataire A |
| Facture commerciale `FAC-AX-2026-0001` | **4** | 7 / 11 / 9 | totaux + panneaux + signataire B |
| Liste de colisage `PL-AX-2026-0001` | **3** | 12 / 15 / — | panneau pays/adresse, **aucune ligne** |

Après correction (§8) : la 27e ligne et les totaux sont sur la **page 3** de la
proforma et de la facture ; la page 4 ne porte plus que les panneaux
pays/banque et le bloc signataire. Le colisage garde 12 puis 15 lignes et une
page 3 sans ligne (panneau pays/adresse seul, corps jusqu'à y≈213).

- **En-tête répété sur chaque page** : bandeau SEMEL, titre et numéro
  réimprimés en haut de chaque page (proforma et facture : 4 pages ; colisage :
  3 pages) ; pied de page `n / total` et raison sociale du vendeur sur chaque
  page.
- **Dernière ligne (27)** : `AX-FIC-0003-27` imprimée page 3 de la proforma et
  de la facture, page 2 du colisage. La répartition est stable dans les quatre
  langues (7/10/10 et 12/15).
- **Titres distincts** par langue : `PROFORMA FATURA` / `TİCARİ FATURA` /
  `ÇEKİ LİSTESİ` (TR), `PROFORMA INVOICE` / `COMMERCIAL INVOICE` /
  `PACKING LIST` (EN), `FACTURE PROFORMA` / `FACTURE COMMERCIALE` /
  `LISTE DE COLISAGE` (FR), `فاتورة أولية` / `فاتورة تجارية` / `قائمة التعبئة`
  (AR). La proforma ne porte jamais le titre de la facture.

### 3.2 Pays, devise, totaux

- `Pays d'origine · Türkiye` et `Pays de destination · Algérie` sur les trois
  documents dans les quatre langues (`Menşe ülke` / `Varış ülkesi` en TR,
  `Country of origin` / `Country of destination` en EN, `بلد المنشأ` /
  `بلد الوجهة` en AR).
- Le pays vendeur n'est **pas dupliqué** avec l'adresse : deux occurrences de
  `Türkiye` seulement (une dans l'adresse, une comme origine), pour le
  vendeur 1 comme pour le vendeur 2.
- Devise `EUR` et total imprimés (`335208.96 EUR` proforma, `335332.41 EUR`
  facture), recalculés en centimes entiers ; sous-total = somme des lignes ;
  aucune dérive d'arrondi.
- Le colisage ne porte **aucun prix, aucun montant, aucune devise** dans les
  quatre langues : ni `EUR`/`USD`/`TRY`, ni `Devise`, ni `Prix unitaire`, ni
  `Sous-total`, ni aucun montant de la commande (`1137.29`, `333958.96`,
  `335208.96`… absents du texte du PDF).

### 3.3 Deux vendeurs fictifs

- Chaque document porte la société de **son** vendeur et jamais celle de
  l'autre (raison sociale, adresse, IBAN, SWIFT, e-mail, taxe) dans les quatre
  langues ; le pied de page et les mentions fiscales suivent la société
  émettrice.
- Le cachet apposé sur la facture du vendeur 2 reste celui de B (aucune fuite
  d'un vendeur à l'autre).

### 3.4 Cachet désactivé et isolation des cachets

- Cachet coupé (signature gardée) : un seul bloc `mark` (la signature), la
  mention du signataire et son nom restent imprimés.
- Tout coupé : aucun bloc `mark`, la mention disparaît, le PDF reste valide et
  plus léger que la version signée (183091 octets contre 184451).
- Réglage par type respecté : A sans cachet sur la proforma, A sans marque sur
  le colisage, B signature + cachet sur la facture ; un choix explicite prime
  sur le type.
- Isolation : le document de A ne contient que `markA`, celui de B que `markB` ;
  le nom de l'autre n'y figure jamais ; un compte sans profil ne reçoit aucune
  marque ; `markChoices` est un triplet booléen strict ; `normalizeMarks`
  refuse un PNG ou une chaîne forgée.

### 3.5 Cadre de page

- Aucun bloc texte, cadre ou marque hors page A4 (595,28 × 841,89 pt) sur les
  12 documents relus (proforma 4 p., facture 4 p., colisage 3 p. × 4 langues).
- Aucune marque ne recouvre un texte ; le bloc signataire n'est imprimé qu'une
  fois, sur la dernière page, dans les quatre langues.

## 4. Résultats des tests

| Commande | Fichiers | Tests |
| --- | --- | --- |
| `node node_modules/vitest/vitest.mjs run server/services/trade-render-ax.test.ts` | 1 | **27 passés** |
| + `trade-documents-as`, `trade-documents-v`, `invoice-pdf`, `invoice-pdf-pays`, `trade-documents`, `quote-pdf-81`, `document-validity`, `order-pdf-import`, `commercial-flow` | 10 | **137 passés, 3 sautés** |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | — | **0 erreur** |

Les 3 tests sautés sont les scénarios PostgreSQL conditionnés par
`SEMEL_TRADE_TEST` / `SEMEL_TRADE_V` (base jetable non ouverte : aucun accès
base dans cette session). Dépendances partagées (`node_modules` du dépôt),
aucune réinstallation.

## 5. Anomalies et écarts constatés (non corrigés)

1. **Arabe : texte non façonné et direction non inversée (RTL)** — constat
   majeur. Les libellés sont bien traduits (`فاتورة أولية`, en-têtes de
   colonnes `رقم القطعة`, `البيان`, `الكمية`, `سعر الوحدة`, `إجمالي البند`,
   champs `بلد المنشأ` / `بلد الوجهة`, bloc `المفوض بالتوقيع`), mais le moteur
   écrit en gauche-droite sans façonnement : la date est rendue **à l'envers**
   (`30-12-2026` au lieu de `2026-12-30`, `15-01-2027` au lieu de
   `2027-01-15`), les dimensions sont inversées (`75 × 90 × 180` pour
   `180 × 90 × 75 cm`), et le séparateur `·` des lignes pays passe **devant**
   le libellé (`Türkiye · بلد المنشأ`). Le texte arabe est donc lisible mais la
   ligne n'est pas dans le bon ordre de lecture. Constaté par test
   (`#200 AX · constat arabe`), aucune correction ici.
2. **Pagination : totaux et signataire rejetés sur une page 4 peu remplie** —
   *(levé au §8)* proforma et facture : pages 1 à 3 = lignes seules, page 4 =
   totaux, panneaux pays/banque et bloc signataire. Avec 27 lignes le moteur
   produit **4 pages** ; la page 4 est à moitié vide. Même constat que le lot
   AS (§5.1 de `docs/recette-AS-200.md`). Corrigé : totaux en page 3, page 4 =
   panneaux + signataire.
3. **Colisage : page 3 sans aucune ligne** — *(inchangé)* les 27 lignes
   tiennent en deux pages (12 puis 15) et la page 3 ne porte que le panneau
   pays + l'adresse du vendeur (corps jusqu'à y≈213). La page est presque
   blanche ; le document « trois pages » n'est pas tenu pour le colisage
   (aucune ligne ne peut être ajoutée sans déborder la page 2).
4. **En-tête répété sur chaque page** — le bandeau SEMEL, le titre et le numéro
   occupent ≈ 110 pt en haut de chaque page (choix du moteur) et contribuent au
   report des totaux en page 4.
5. **Pays vendeur en double sur le colisage** — page 3 du colisage : le panneau
   « Adresse » reprend l'adresse du vendeur qui se termine déjà par
   « Türkiye », et la ligne « Pays d'origine · Türkiye » figure au-dessus : le
   pays apparaît deux fois. Pas de doublon dans le panneau émetteur des
   factures.
6. **Colisage sans cachet ni signature** — réglage `packing` de A à false : la
   page 3 ne porte aucun bloc signataire. Conforme au réglage, à confirmer côté
   métier pour une expédition internationale.
7. **Pas de signature cryptographique** — « cachet » et « signature » sont des
   images JPEG (`addImage`), sans champ `/Sig`, sans certificat ni horodatage.
   Constat déjà relevé au lot V.
8. **Textes d'exemple non traduits dans les langues autres que le français** —
   en TR, EN et AR, les libellés du document sont traduits mais les données
   fictives restent en français (raison sociale, adresse, désignations) : c'est
   attendu (données saisies), noté pour mémoire.

## 6. Limites

- Les contrôles portent sur le **modèle de blocs** (`buildInvoicePages`) et sur
  le **texte relu du PDF** (`pdf-parse`) ; aucune rasterisation page par page
  n'a été faite (aucun outil de rendu d'image dans le dépôt). Les largeurs sont
  des estimations (0,55 em / 0,58 em gras) : elles écartent les débordements
  grossiers, pas une marge au point près.
- Les scénarios PostgreSQL jetables (`SEMEL_TRADE_TEST`, `SEMEL_TRADE_V`) ne
  sont pas exécutés : aucune base ouverte.
- Les langues UK et RU ne sont pas rejouées ici (couverte par
  `invoice-pdf-pays.test.ts`, vert).
- Aucun vrai cachet, aucune image réelle, aucune donnée client.

## 7. Commandes exécutées

Depuis `D:\Codex-Semel\30-ax-preuves-documents` (branche
`qa/30-ax-preuves-documents`, base `cfa5231e`), `node_modules` partagé du
dépôt, aucune installation :

```bash
node node_modules/vitest/vitest.mjs run server/services/trade-render-ax.test.ts
node node_modules/vitest/vitest.mjs run \
  server/services/trade-render-ax.test.ts \
  server/services/trade-documents-as.test.ts \
  server/services/trade-documents-v.test.ts \
  server/services/invoice-pdf.test.ts \
  server/services/invoice-pdf-pays.test.ts \
  server/services/trade-documents.test.ts \
  server/services/quote-pdf-81.test.ts \
  server/services/document-validity.test.ts
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
```

## 8. Correction de pagination (2e commit du lot)

Modifié : `server/services/invoice-pdf.ts` (moteur partagé par les trois
documents), `server/services/trade-documents-as.test.ts` (constats de
pagination du lot AS mis à jour) et `server/services/trade-render-ax.test.ts`
(27 contrôles).

Trois changements dans `buildInvoicePages` :

1. **Page de continuation** (`start()`, `continuation = pages.length > 0`) :
   bandeau SEMEL, logo, titre et numéro restent imprimés sur chaque page, mais
   la ligne de dates (date, commande, validité) n'est imprimée que sur la
   première page ; `y` repart de 108 au lieu de 127 sur les pages suivantes.
2. **Tableau** (`cells`) : une ligne ne se coupe plus en deux pages — la place
   requise est la hauteur entière de la ligne (`n` blocs) et non un seul bloc ;
   `count` est borné à au moins 1. Sans cela la boucle tournait à vide après un
   saut de page et empilait des pages sans en-tête (page 2 vide constatée
   pendant la correction).
3. **`reserve(h)`** (remplace `ensure` pour le tableau, les paragraphes et le
   signataire) : jamais de saut de page pour un bloc isolé en haut d'une page
   neuve ; sur une page neuve la hauteur est ramenée à la place réelle et `y`
   avance d'autant (pas d'empilement de pages).

Effet mesuré sur le jeu fictif AX (27 lignes) : proforma et facture **7 / 11 /
9** lignes, totaux (total des articles, devise, sous-total, transport, taxe,
total) sur la **page 3** sous la 27e ligne, page 4 = panneaux pays/banque +
signataire. Les pieds de page restent `n / 4`. Colisage inchangé (12 / 15,
page 3 sans ligne). Le test AS « les totaux tombent sur la page 4 » a été
réécrit pour constater la nouvelle pagination ; les autres contrôles AS, V et
pays restent verts.

Limites de la correction : les panneaux pays/banque et le signataire restent
sur la page 4 (ils ne tiennent pas sous les totaux de la page 3) ; la page 4
reste donc à moitié vide (corps jusqu'à y≈265) et le colisage garde sa page 3
sans ligne. L'arabe (direction, dates à l'envers) n'est pas corrigé ici.
