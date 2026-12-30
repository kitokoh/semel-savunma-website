# Recette AS · Vérification des trois PDF d'export · #200 · P1

Lot AS · #200 · P1 · dossier `D:\Codex-Semel\30-as-documents-export` ·
branche `qa/30-as-documents-export` · base `dbfa9194`.

Vérification du moteur existant, **sans le modifier** : proforma, facture
commerciale et liste de colisage, sur une commande **fictive** de 27 lignes,
noms longs et deux signataires distincts. Données fictives uniquement
(`@exemple.invalid`, sociétés « FICTIVE », montants inventés, aplats JPEG
générés localement). **Aucun cachet réel**, aucun envoi, aucun accès base ni
production.

## 1. Périmètre et fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `server/services/trade-documents-as.test.ts` | 16 contrôles (rendu, pagination, pays, devise, totaux, cachet, isolation, cadre) |
| `docs/recette-AS-200.md` | cette fiche |

Aucun service, aucun schéma, aucun fichier partagé n'est modifié. Les
écarts constatés sont consignés en §5, sans correction.

Fichiers lus (non modifiés) : `server/services/invoice-pdf.ts`,
`server/services/packing-list.ts`, `server/services/trade-profile.ts`,
`server/services/commercial-flow.ts`, `shared/documentCopy.ts`,
`docs/recette-V-200.md`.

## 2. Commande fictive utilisée

- **Vendeur** : `FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.`, adresse
  longue sur deux lignes (Konya, Türkiye), pays vendeur `Türkiye`, origine
  `Türkiye`.
- **Acheteur** : `SOCIÉTÉ FICTIVE DE DISTRIBUTION ET DE MAINTENANCE
  INDUSTRIELLE SARL`, adresse longue (Alger, Algérie), pays de destination
  `Algérie`.
- **Lignes** : 27 lignes, désignations longues sur deux lignes (nom + « lot
  fictif no NN »), codes `AS-FIC-0001-01` … , quantités 1 à 7, prix unitaires
  à deux décimales, échéance `2027-01-15`.
- **Totaux** : sous-total = somme des lignes en centimes entiers, transport
  `1250.00`, taxe `0.00` (proforma) ou `123.45` (facture commerciale), total =
  sous-total + transport + taxe ; devise `EUR`.
- **Signataires** : A (émetteur, signature + cachet par défaut, cachet coupé
  sur la proforma, tout coupé sur le colisage) et B (responsable ADV,
  signature + cachet sur la facture commerciale uniquement). Marques = aplats
  JPEG gris/clair, jamais un cachet réel.
- **Colisage** : 6 colis, poids brut `184.500 kg`, net `161.000 kg`,
  dimensions `180 × 90 × 75 cm`, transporteur fictif, suivi `AS-TR-0000`.

## 3. Ce qui est vérifié

### 3.1 Pagination et contenu des trois documents

| Document | Pages | Constat |
| --- | --- | --- |
| Proforma `PF-AS-2026-0001` | **4** | 3 pages de lignes + page 4 : totaux, panneaux pays/banque, signataire A |
| Facture commerciale `FAC-AS-2026-0001` | **4** | même pagination, titre et numéro propres, taxe `123.45`, signataire B |
| Liste de colisage `PL-AS-2026-0001` | **3** | aucune ligne de prix, aucun code devise, aucun bloc signataire |

- Pieds de page numérotés sur le total réel : `1 / 4` … `4 / 4` (proforma et
  facture), `1 / 3` … `3 / 3` (colisage).
- Les totaux, les panneaux pays/banque et le bloc signataire ne figurent que
  sur la dernière page (page 4 pour la proforma et la facture) : voir §5.1.
- Titres distincts : `FACTURE PROFORMA`, `FACTURE COMMERCIALE`,
  `LISTE DE COLISAGE` ; la proforma ne porte jamais le titre de la facture.
- Le colisage ne contient ni `EUR`, ni prix unitaire, ni sous-total, ni
  « Devise » ; seuls le comptage « Total des articles » et les mentions
  légales de la société restent.

### 3.2 Pays, devise, totaux

- `Pays d’origine · Türkiye` et `Pays de destination · Algérie` imprimés sur
  la proforma, la facture et le colisage ; le pays vendeur n'est pas répété en
  doublon de l'adresse (l'adresse se termine par « Türkiye »).
- `Devise   EUR` et `615.84 EUR` (proforma) / total avec taxe (facture) ; le
  total imprimé est `sous-total + transport + taxe` recalculé en centimes
  entiers par `offerTotals`, `lineTotalCents`, `priceCents`, `formatCents`.
- La somme des lignes en centimes est égale au sous-total ; aucune dérive
  d'arrondi constatée sur les 27 lignes.

### 3.3 Cachet désactivé

- Cachet coupé, signature conservée : un seul bloc `mark` (la signature), la
  mention « Signataire habilité » et le nom du signataire restent imprimés.
- Signature **et** cachet coupés : aucun bloc `mark`, aucune mention
  « Signataire habilité », aucun nom de signataire, aucune chaîne
  `data:image` dans le texte.
- PDF sans marques valide (`validPdf`) et plus léger que le PDF signé.
- Réglage par type respecté : cachet coupé sur la proforma de A, colisage de A
  sans marque, facture commerciale de B avec signature + cachet, rien pour B
  sur la proforma ; un choix explicite à l'émission prime sur le type.

### 3.4 Isolation des signatures

- Chaque signataire n'appose que ses propres marques : le PDF de A ne contient
  que `markA`, celui de B que `markB`, et le nom de l'autre n'y figure jamais.
- Profil par compte : chaque signataire a son propre enregistrement
  `trade.signer.<compte>` ; un compte sans profil ne reçoit aucune marque ;
  aucune fuite croisée d'image entre les deux profils.
- `markChoices` est un triplet booléen strict (aucune image, aucun
  identifiant de signataire tiers) ; `normalizeMarks` refuse un PNG, une
  chaîne forgée ou un JPEG non conforme.
- Nommage des fichiers : `proforma-PF-AS-2026-0001.pdf`,
  `commercial-invoice-FAC-AS-2026-0001.pdf`,
  `packing-list-PL-AS-2026-0001.pdf`.

### 3.5 Cadre de page

- Aucun bloc texte, cadre ou marque ne sort de la page A4 (595,28 × 841,89
  pt) sur les 11 pages produites (proforma 4, facture 4, colisage 3).
- Aucune marque ne recouvre un texte : le numéro de page et le pied de page
  restent lisibles.

## 4. Résultats des tests

| Commande | Fichiers | Tests |
| --- | --- | --- |
| `node node_modules/vitest/vitest.mjs run server/services/trade-documents-as.test.ts` | 1 | **16 passés** |
| + `trade-documents-v`, `invoice-pdf`, `invoice-pdf-pays`, `trade-documents`, `quote-pdf-81`, `document-validity` | 7 | **81 passés, 3 sautés** |

Les 3 tests sautés sont les scénarios PostgreSQL conditionnés par
`SEMEL_TRADE_TEST` / `SEMEL_TRADE_V` (base jetable non ouverte ici) : aucun
accès base dans cette session, conformément à la consigne.

## 5. Défauts et écarts constatés (non corrigés)

1. **Pagination : totaux et signataire rejetés sur une page 4 vide** — pages 1
   à 3 (proforma et facture) : le tableau des lignes occupe toute la place et
   la page 4 ne porte que les totaux, les panneaux pays/banque et le bloc
   signataire. Avec 27 lignes, le moteur produit **4 pages** au lieu de 3 : la
   commande « trois pages » n'est donc pas tenue par le moteur actuel pour un
   document avec total. Le pied de page reste cohérent (`4 / 4`), mais la page
   4 est très peu remplie (environ 400 pt sur 842). La pagination dépend du
   nombre de lignes : 12 lignes → 2 pages, 14–22 lignes → 3 pages pour la
   proforma, 23 lignes et plus → 4 pages ; le colisage, sans bloc de totaux,
   tient 27 lignes en 3 pages.
2. **Liste de colisage : dernière page presque vide** — page 3 : le tableau
   s'arrête vers y≈240 et la page porte seulement le panneau pays et l'adresse
   du vendeur. Aucun débordement, mais la page est à moitié blanche.
3. **En-tête répété sur chaque page** — pages 2 à 4 (proforma et facture) et
   pages 2 à 3 (colisage) : le bandeau SEMEL, le titre et le numéro sont
   réimprimés en haut de chaque page. C'est un choix du moteur, mais il occupe
   environ 110 pt de chaque page et contribue au report des totaux en page 4.
4. **Pan « Documents internationaux » scindé sur deux colonnes** — page 4 :
   les lignes « Pays d'origine », « Pays de destination », « Incoterm » et
   « Conditions de paiement » sont dans la colonne de gauche, « Banque »,
   « Bénéficiaire », « IBAN », « SWIFT / BIC » dans celle de droite ; la ligne
   « Conditions de paiement » se replie sur deux lignes (y=300 et y=312) et
   reste dans le cadre. Aucune collision avec la colonne de droite, mais la
   lecture des conditions de paiement est coupée.
5. **Nom du signataire replié sur deux lignes** — page 4 : « Signataire B —
   Responsable ADV (fictif) » se replie en deux lignes (y=375 et y=388) puis
   la fonction en y=401 ; la marque de signature est placée à droite (x=281)
   sans recouvrir ces lignes. Aucun débordement.
6. **Colisage sans cachet** — page 3 : le colisage ne porte aucun bloc
   signataire ni cachet (réglage `packing` de A à false) ; conforme au
   réglage, mais à confirmer côté métier pour une expédition internationale.
7. **Pays vendeur en double dans le panneau colisage** — page 3 : le panneau
   « Adresse » du colisage reprend l'adresse du vendeur, qui se termine déjà
   par « Türkiye », et la ligne « Pays d'origine · Türkiye » figure au-dessus :
   le pays apparaît donc deux fois sur le colisage (une fois dans l'adresse,
   une fois comme origine). Pas de doublon dans le panneau émetteur des
   factures (vérifié).
8. **Pas de signature cryptographique** — constat déjà relevé au lot V : le
   « cachet » et la « signature » sont des images JPEG (`addImage`), sans
   champ `/Sig`, sans certificat ni horodatage. Aucune garantie d'intégrité
   juridique n'est apportée par le PDF lui-même.

## 6. Limites

- Les contrôles portent sur le **modèle de blocs** rendu par
  `buildInvoicePages` (positions, tailles, textes) et sur la validité du
  buffer PDF (`validPdf`) ; aucune rasterisation page par page n'a été faite
  dans cette session (aucun outil de rendu d'image disponible dans le dépôt).
  Les mesures de largeur sont des estimations (0,55 em / 0,58 em gras) : elles
  suffisent à écarter les débordements grossiers, pas à garantir une marge au
  point près.
- Les scénarios PostgreSQL jetables (`SEMEL_TRADE_TEST`, `SEMEL_TRADE_V`) ne
  sont pas exécutés : aucune base ouverte.
- Le rendu arabe (RTL) et les six langues ne sont pas rejoués ici (couverts
  par `invoice-pdf-pays.test.ts`, vert).
- Aucun vrai cachet, aucune image réelle, aucune donnée client : les marques
  sont des aplats JPEG générés dans le test.

## 7. Commandes exécutées

Depuis `D:\Codex-Semel\30-as-documents-export` (branche
`qa/30-as-documents-export`, base `dbfa9194`), `node_modules` partagé du
dépôt voisin, aucune installation :

```bash
node node_modules/vitest/vitest.mjs run server/services/trade-documents-as.test.ts
node node_modules/vitest/vitest.mjs run \
  server/services/trade-documents-as.test.ts \
  server/services/trade-documents-v.test.ts \
  server/services/invoice-pdf.test.ts \
  server/services/invoice-pdf-pays.test.ts \
  server/services/trade-documents.test.ts \
  server/services/quote-pdf-81.test.ts \
  server/services/document-validity.test.ts
```
