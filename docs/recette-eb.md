# Recette EB · Colisage international et signatures · #200 · P1

Lot EB · #200 · P1 · dossier `D:\Codex-Semel\equipe-janvier\EB` ·
branche `lot/eb-colisage` · base `854f791e`.

Essai de documents de **deux colis avec des pays distincts** (Algérie et
Tunisie), **unités**, **adresses longues**, **27 lignes** et **signatures
fictives optionnelles**, dans les **six langues** (FR, TR, EN, AR, RU, UK).
Le moteur partagé n'est **pas modifié** : le test constate ce qu'il imprime.

Données **fictives uniquement** : domaines `@exemple.invalid`, sociétés
« FICTIVE », montants inventés, aplats JPEG générés localement. **Aucun cachet
réel**, aucun envoi, aucun accès base ni production, aucun PDF dans Git.

## 1. Périmètre et fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `server/services/trade-documents-eb.test.ts` | 42 contrôles (blocs rendus + texte relu du PDF), aperçus écrits hors dépôt |
| `docs/recette-eb.md` | cette fiche |

Aucun service, aucun schéma, aucun fichier partagé n'est modifié.
Fichiers lus (non modifiés) : `server/services/invoice-pdf.ts`,
`server/services/packing-list.ts`, `server/services/trade-profile.ts`,
`shared/documentCopy.ts`.

**Preuves anonymisées** écrites par le test, hors dépôt (jamais dans Git) :
`D:\Codex-Semel\output\EB\` — 30 PDF fictifs. L'écriture n'a lieu que si
`SEMEL_EB_PREVIEW_DIR` désigne un chemin absolu ; sans cette variable, le test
n'écrit rien.

## 2. Jeu de données fictif

- **Vendeur (émetteur)** : `FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE
  A.Ş.`, Konya, Türkiye, IBAN `TR00 … 0001`, SWIFT `FICTXXXX`.
- **Colis 1 — Algérie** : `SOCIÉTÉ FICTIVE DE DISTRIBUTION ET DE MAINTENANCE
  INDUSTRIELLE SARL`, « Immeuble fictif Le Phare, étage 14, bureau 1402,
  boulevard des Caravanes, quartier fictif, 16000 Alger, Algérie »,
  **18 lignes**, colisage `PL-EB-2026-0001`, suivi `EB-TR-0000`,
  **2 colis**, brut `18.500 kg`, net `16.000 kg`.
- **Colis 2 — Tunisie** : `SOCIÉTÉ FICTIVE DES ATELIERS MÉCANIQUES ET NAVALS
  SARL`, « Entrepôt fictif no 9, quai des Chargeurs, zone portuaire fictive de
  Radès, 20100 Tunis, Tunisie », **9 lignes**, colisage `PL-EB-2026-0002`,
  suivi `EB-TR-0001`, **1 colis**, brut `9.250 kg`, net `8.000 kg`.
- **Lignes** : 27 au total (18 + 9), codes `EB-FIC-000x-NN` distincts,
  désignations longues, quantités 1 à 5.
- **Dimensions** : `180 × 90 × 75 cm` sur les deux colis.
- **Totaux (documents chiffrés seulement)** : sous-total, transport `1250.00`,
  taxe `0.00` (proforma) ou `123.45` (facture commerciale), devise `EUR`.
- **Signataires** : A (émetteur ; marques par défaut, **rien sur le
  colisage**) et B (responsable ADV ; **signature seule sur le colisage**,
  signature + cachet sur la facture commerciale). Marques = aplats JPEG gris
  tous distincts (`markA`, `stampA`, `markB`, `stampB`), jamais un vrai cachet.

## 3. Ce qui est vérifié

### 3.1 Proforma, facture commerciale et colisage ne se confondent pas

- Pour chacune des six langues, chaque document porte **son propre titre** et
  **jamais celui d'un autre** : la proforma ne porte pas le titre de la facture
  commerciale, la facture commerciale n'est jamais une proforma, le colisage
  n'est ni l'un ni l'autre.
- Titres par langue (tels que `documentTerms` les imprime) : FR `FACTURE
  PROFORMA` / `FACTURE COMMERCIALE` / `LISTE DE COLISAGE` ; TR `PROFORMA
  FATURA` / `TİCARİ FATURA` / `ÇEKİ LİSTESİ` ; EN `PROFORMA INVOICE` /
  `COMMERCIAL INVOICE` / `PACKING LIST` ; AR `فاتورة أولية` / `فاتورة تجارية` /
  `قائمة التعبئة` ; RU `СЧЁТ-ПРОФОРМА` / `КОММЕРЧЕСКИЙ ИНВОЙС` /
  `УПАКОВОЧНЫЙ ЛИСТ` ; UK `РАХУНОК-ПРОФОРМА` / `КОМЕРЦІЙНИЙ ІНВОЙС` /
  `ПАКУВАЛЬНИЙ ЛИСТ`.
- La facture commerciale porte sa taxe (`123.45`), la proforma non (`0.00`) ;
  les deux totaux diffèrent.

### 3.2 Deux colis, deux pays distincts

- Chaque colisage porte **son pays, sa société et son adresse**, jamais ceux de
  l'autre colis (contrôle en blocs **et** dans le texte relu du PDF, six
  langues).
- Numéros de colisage distincts et noms de fichier sûrs :
  `packing-list-PL-EB-2026-0001.pdf` / `…-0002.pdf`,
  `proforma-PF-EB-2026-0001.pdf`, `commercial-invoice-FAC-EB-2026-0001.pdf`.
- **Unités** : nombre de colis, poids brut et net imprimés avec leur unité
  (`18.500 kg`, `16.000 kg`, `9.250 kg`, `8.000 kg`).
- **Adresses longues** : l'adresse complète est présente (repliée sur plusieurs
  lignes, jamais tronquée) et aucun bloc texte ne sort de la page A4.

### 3.3 27 lignes, pagination, aucune page blanche

- 27 lignes au total, réparties 18 + 9, codes tous distincts.
- Chaque page porte son titre, son pied `i / n` et la société émettrice, dans
  les six langues.
- **Aucune page blanche** : chaque page du PDF relu porte du texte (hors
  marqueur `-- i of n --`).
- Le nombre de pages rendues correspond aux blocs calculés.
- Chaque colis imprime ses propres lignes, la dernière sur une page réelle ;
  aucun colis n'emporte les lignes de l'autre.

### 3.4 Le colisage ne dévoile aucun prix

- Aucun montant de la commande (prix unitaires, totaux de ligne, sous-total,
  transport, taxe, total) dans le texte relu, **six langues**.
- Aucun code devise (`EUR`, `USD`, `TRY`), aucun `€`, aucun intitulé de prix
  (`Prix unitaire`, `Sous-total`, `Total TTC`, `Total HT`, `Devise`,
  `Unit price`, `Subtotal`, `Birim fiyat`).
- Le colisage porte bien les **quantités**, jamais un montant.

### 3.5 Le cachet appartient au signataire actif

- Chaque signataire n'appose **que ses propres marques** : A (proforma) ne porte
  jamais les marques de B, B (facture commerciale) ne porte jamais celles de A.
- Le **nom imprimé** est celui du signataire actif, jamais l'autre.
- Le colisage signé par B porte **le cachet de B** (une seule marque), jamais
  celui de A.
- **Aucune signature réutilisée** : les quatre aplats sont distincts, et les
  marques utilisées sur la proforma et sur la facture commerciale n'ont aucun
  élément en commun.
- Le réglage **par type** s'applique (A : rien sur le colisage ; B : signature
  seule sur le colisage, signature + cachet sur la facture) et un **choix
  explicite** le prime.
- Sans marque : le colisage part **sans signature ni mention**, reste un PDF
  valide. Signature seule : une marque, pas de cachet.
- `normalizeMarks` conserve les deux images fictives distinctes.

### 3.6 Dimensions 180 × 90 × 75 cm lisibles de gauche à droite

- Libellé de dimensions présent dans les six langues (`Dimensions` FR/EN,
  `Ölçüler` TR, `الأبعاد` AR, `Розміри` UK, `Размеры` RU).
- FR, TR, EN, RU, UK : les cotes sortent dans l'ordre `180 × 90 × 75 cm`,
  jamais `75 × 90 × 180`.
- **Arabe** : le texte relu porte `180 × 90 × 75 cm` puis le libellé arabe
  (`180 × 90 × 75 cm ﺍﻷﺑﻌﺎﺩ`), jamais les cotes inversées.
- Le moteur imprime la ligne en **un seul bloc** (`الأبعاد 180 × 90 × 75 cm`)
  mais la valeur numérique sort en **run LTR distinct** : la conversion bidi
  du moteur partagé (branche `pair` de `buildInvoicePdf`) préserve l'ordre des
  cotes. **Aucune modification du moteur n'a été nécessaire.**
- Les cotes ne sont **jamais coupées entre deux pages**.

### 3.7 Aucune donnée absente inventée

- Un champ pays de destination inconnu est rendu par un **tiret explicite**
  (`Pays de destination · —`), jamais par une valeur devinée ; le pays
  d'origine du vendeur reste celui du vendeur.
- Sans dimensions : **aucun** libellé ni valeur de dimensions imprimé.
- Sans contact transporteur : aucune valeur fabriquée (ni suivi, ni adresse).

### 3.8 Validité du fichier rendu

- Chaque PDF commence par `%PDF-` et son texte relu n'est jamais vide.
- Le colisage reste léger (< 1,5 Mo) et ne contient pas de `JavaScript`.

## 4. Commandes et résultats

Exécutés depuis `D:\Codex-Semel\equipe-janvier\EB` :

```
node node_modules/vitest/vitest.mjs run server/services/trade-documents-eb.test.ts
→ Test Files  1 passed (1) · Tests  42 passed (42) · 25,7 s

SEMEL_EB_PREVIEW_DIR="D:/Codex-Semel/output/EB" node node_modules/vitest/vitest.mjs run server/services/trade-documents-eb.test.ts
→ 42 passed (42) · 28,5 s · 30 PDF fictifs écrits hors dépôt

node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
→ exit 0, aucune erreur
```

Contrôle croisé (lot AX, non modifié) :

```
node node_modules/vitest/vitest.mjs run server/services/trade-render-ax.test.ts
→ 26 passed (26) · 66,5 s
```

### Tests non exécutés (et pourquoi)

- `server/services/trade-documents.test.ts` exige une base PostgreSQL jetable
  (`SEMEL_TRADE_TEST=1`) : **ignoré**, aucune base disponible sur ce PC.
- **Clavier et écrans 360 / 1440 px** : `jsdom`, `@testing-library` et
  Playwright ne sont pas dans les dépendances du dépôt (`e2e/node_modules`
  absent) ; le navigateur Chromium installé ne peut pas être piloté sans
  installation. **Tests non écrits et non exécutés** — voir §6.
- Installation, compilation complète, seconde instance du site, Docker :
  **non lancés** (consigne du PM, PC partagé).

## 5. Limites et points d'attention

1. **Moteur partagé en lecture seule.** Les constats portent sur
   `buildInvoicePages` / `buildInvoicePdf` à la base `854f791e` ; aucune
   correction n'a été apportée. La branche `pair` de `buildInvoicePdf`
   (commit `ffcf0e4b`, intégré à la base) sépare déjà la valeur numérique du
   libellé arabe : les cotes restent dans l'ordre.
2. **Extraction bidi de `pdf-parse`.** Sur un run unique mélangeant libellé
   arabe et cotes, `pdf-parse` peut inverser les groupes de chiffres (constat
   du lot AX, §5 de `docs/recette-AX.md`). Le test vérifie l'ordre **réellement
   extrait** du PDF produit par le moteur, et non un PDF synthétique.
3. **`pdf-parse` et la langue.** Les titres RU/UK sont relus tels quels ; les
   formes de présentation arabes sont normalisées (NFKC) avant comparaison,
   comme dans le lot AX.
4. **Jonction `node_modules`.** Le worktree EB n'a pas de `node_modules` propre :
   une jonction vers `D:\Codex-Semel\semel-savunma-website\node_modules` a été
   posée pour exécuter Vitest sans installation. Elle est **ignorée par Git**
   (`.gitignore` couvre `node_modules/`) et **ne fait pas partie du commit** ;
   elle peut être supprimée sans conséquence.
5. **Aucun raccordement au moteur partagé n'est requis** pour ce lot : aucun
   fichier commun n'a été modifié.

## 6. Reste à faire au PM (hors périmètre exécutable ici)

- **Tests clavier et écrans 360 / 1440 px** : à passer dans la recette lourde
  centralisée, avec les navigateurs de l'environnement d'intégration. Points à
  couvrir : navigation clavier de la liste des colisages (Tab / Entrée /
  Échap), ouverture du colisage depuis la commande, affichage à 360 px
  (adresse longue, tableau de 27 lignes) et 1440 px.
- **Accès par rôle** : les contrôles d'accès du parcours colisage restent ceux
  de la base `854f791e` (non modifiés par ce lot).
- **Revue finale et push groupé** : réservés au PM.

## 7. Livraison

- Chemin : `D:\Codex-Semel\equipe-janvier\EB`
- Branche : `lot/eb-colisage`
- Commit local ciblé : voir `git log -1 --format='%H %s'` sur la branche.
- Aucun push, aucune fusion, aucune suppression de branche.
