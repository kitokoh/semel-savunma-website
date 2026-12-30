# Recette AB · #189 — Recherche par NSN et référence

Lot AB · P1. Branche `qa/30-ab-recherche-nsn`, base `1ae16474`.
Aucun secret, aucune donnée réelle, aucune production, aucun envoi.

## 1. Ce qui a été vérifié

Recherche par NSN et référence : variantes d'écriture (tirets, espaces,
casse), référence partielle, collisions de codes, résultat absent, ouverture
de la fiche exacte, et non-exposition des produits masqués et des prix privés.

Le test dédié est `server/search-nsn.test.ts` : il exerce le **vrai**
`server/db.ts` (donc le vrai SQL de la recherche : `catalogueMatch`,
`catalogueRank`, `searchGlobalProducts`, `listProductsPaged`,
`searchActiveProducts`, `getProductByCode`, `withPublicPrices`) à travers le
vrai routeur tRPC, sur un magasin **fictif en mémoire**. Ce poste n'a ni base
PostgreSQL ni Docker ; le traducteur SQL du test reproduit le `ILIKE` de
PostgreSQL (insensible à la casse, `\` caractère d'échappement par défaut, donc
`%` et `_` littéraux une fois échappés). Toute forme SQL non reconnue fait
échouer le test : un filtre ignoré ne peut pas faire passer une assertion.

Données fictives du test (aucune valeur réelle) :

| Code | NSN | P/N | Code stock | État | Prix |
| --- | --- | --- | --- | --- | --- |
| `AB-5945-0001` | `5945-00-768-7083` | `PN-AA-111` | `STK-0001` | actif | public 1250,00 EUR (+ échantillon 1450,00, min 2) et privé 999,99 USD |
| `AB-5945-0002` | `5945-00-768-7083` | `PN-AA-111` | `STK-0002` | actif | privé 888,88 EUR |
| `AB-2530-0001` | `2530014127788` | `PN-BB-222` | `STK-0003` | actif | public expiré 777,77 EUR |
| `AB-3020-0001` | `3020 01 022 8276` | `PN-CC-333` | `STK-0004` | actif | — |
| `AB-5945-0003` | `5945-00-768-7083` | `PN-AA-111` | `STK-0005` | **désactivé** | — |
| `AB-M113-9999` | — | `M113-KIT-01` | `STK-0006` | actif | — |

## 2. Résultats

### 2.1 Variantes d'écriture du NSN

| Saisie | Résultat attendu | Statut |
| --- | --- | --- |
| `5945-00-768-7083`, `  5945-00-768-7083  `, avec tabulation ou saut de ligne | les deux fiches actives, la désactivée exclue | **vérifié** |
| `5945 00 768 7083`, `5945007687083`, `5945-007687083`, `5945--00--768--7083` | les deux fiches actives | **vérifié** |
| `2530-01-412-7788` et `2530014127788` (fiche stockée sans tirets) | `AB-2530-0001` | **vérifié** |
| `5945 00 768 7083` (saisie avec espaces vers fiche à tirets) | les deux fiches actives | **vérifié** |
| `3020-01-022-8276` ou `3020010228276` (fiche dont le NSN est stocké **avec des espaces**) | — | **limite constatée** : seule la saisie littérale `3020 01 022 8276` trouve la fiche. `searchTerms` ne fabrique que la forme par tirets, jamais la forme par espaces. |
| `594` (moins de 4 chiffres) | pas d'élargissement : `searchTerms("594")` = `["594"]` | **vérifié** |

### 2.2 Référence partielle et casse

- `M113-KIT`, `m113-kit`, `KIT-01`, `stk-0006` → `AB-M113-9999` : **vérifié**.
- `PN-AA-111` → les deux variantes `AB-5945-0001` et `AB-5945-0002` : **vérifié**.
- `hydraulique` / `HYDRAULIQUE` (désignation, insensible à la casse) → `AB-2530-0001` : **vérifié**.
- `%` et `_` restent littéraux : aucun résultat, pas tout le catalogue : **vérifié**.

### 2.3 Collisions de codes et rang

- Collision de NSN (deux fiches actives + une désactivée) : les deux actives
  sortent, la désactivée jamais, la fiche exacte en tête : **vérifié**.
- Un code exact (`AB-5945-0002`) remonte avant une fiche qui le contient
  seulement : **vérifié**.
- Le total paginé (`products.paged`) compte la même population que la liste
  filtrée (2) : **vérifié**.

### 2.4 Résultat absent

- Terme sans correspondance : liste vide, `includeInactive: false`, aucune
  erreur : **vérifié**.
- Référence absente de la fiche produit (`products.detail`) : `null` : **vérifié**.

### 2.5 Ouverture de la fiche exacte

| Saisie dans `products.detail` | Résultat | Statut |
| --- | --- | --- |
| code exact `AB-2530-0001` | la fiche, NSN `2530014127788` | **vérifié** |
| code stock `STK-0004` | `AB-3020-0001` | **vérifié** |
| NSN exact tel que stocké `2530014127788` | `AB-2530-0001` | **vérifié** |
| NSN à tirets `5945-00-768-7083` (collision) | une seule fiche active, jamais la désactivée | **vérifié** |
| code stock d'une fiche désactivée `STK-0005` | `null` | **vérifié** |
| NSN à tirets `2530-01-412-7788` d'une fiche stockée **sans tirets** | `null` | **limite constatée** : `getProductByCode` compare à la lettre. La recherche, elle, retrouve la fiche ; l'ouverture depuis un résultat passe par le code stock. |

### 2.6 Produits masqués et prix privés

- Recherche publique : jamais de fiche désactivée : **vérifié**.
- Administrateur : voit la fiche désactivée, marquée `active: false` : **vérifié**.
- Catalogue paginé public : la fiche désactivée est exclue : **vérifié**.
- Seul le prix marqué `publicVisible` sort, avec échantillon et minimum :
  **vérifié** ; les montants privés (`999.99`, `888.88`) et la devise privée
  (`USD`) n'apparaissent nulle part dans la réponse sérialisée : **vérifié**.
- Prix public expiré : non exposé : **vérifié**.
- Le détail public n'expose pas le prix privé : **vérifié**.
- Aucun champ de prix privé (`prices`, `privatePrice`, `priceHistory`) dans
  les résultats : **vérifié**.

## 3. Défaut reproduit ? Correction ?

**Aucun défaut n'a été reproduit** sur le périmètre demandé : les variantes
d'écriture, la référence partielle, la casse, les collisions, le résultat
absent, l'ouverture de la fiche exacte et la non-exposition des produits
masqués et des prix privés se comportent comme attendu.

Conséquence : **aucune modification de code applicatif**. Le périmètre
« corriger uniquement la recherche, hors routeurs partagés » n'a pas eu à
être ouvert. Seuls sont ajoutés le test dédié et la présente recette.

## 4. Points non démontrés

1. **Pas de base PostgreSQL réelle** : le test s'appuie sur un magasin fictif
   en mémoire et sur le traducteur `ILIKE` du test. Le comportement de
   PostgreSQL lui-même (collation, `ILIKE` sur `text[]`, plan d'exécution)
   n'est pas exercé ici ; il l'est par les tests existants
   (`server/_core/db.test.ts` ouvrant une vraie base) que cette recette ne
   relance pas (Docker interdit sur ce poste).
2. **NSN stocké avec des espaces** : une saisie groupée par tirets ou en
   chiffres seuls ne retrouve pas une fiche dont le NSN est stocké
   « 3020 01 022 8276 ». Corriger demanderait soit d'écrire dans la table
   (hors périmètre), soit d'ajouter une forme par espaces dans
   `searchTerms` (fonction partagée, hors « recherche seulement »).
3. **Détail par NSN à tirets d'une fiche stockée sans tirets** :
   `getProductByCode` ne normalise pas le NSN ; `products.detail` renvoie
   `null` pour `2530-01-412-7788` alors que la recherche retrouve la fiche.
   Non corrigé (hors périmètre « recherche seulement »).
4. **Composant d'interface** : `GlobalProductSearch` et son test existant
   (`client/src/components/GlobalProductSearch.test.tsx`) sont exécutés et
   verts, mais la recette ne fait pas de rendu navigateur réel (pas de
   clic, pas de saisie réelle) : la vérification d'interface est statique
   (rendu serveur) et non un parcours cliqué.
5. **Recherche `products.search`** (résultats actifs, sans pagination) :
   couverte par le même `catalogueMatch` que la recherche globale ; elle
   n'est pas testée séparément ici.

## 5. Exécution

```
node node_modules/vitest/vitest.mjs run server/search-nsn.test.ts \
  shared/catalogue-search.test.ts client/src/components/GlobalProductSearch.test.tsx
```

Résultat : **3 fichiers, 42 tests, 42 réussis** (28 pour `search-nsn.test.ts`,
5 pour `catalogue-search.test.ts`, 9 pour `GlobalProductSearch.test.tsx`).

Vitest est lancé via `node node_modules/vitest/vitest.mjs` car `npx vitest`
ne résout pas le binaire dans cette copie partielle (dépendances partagées en
lecture seule). Aucune installation, aucun Docker, un seul processus.
