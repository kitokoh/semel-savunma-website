# Recette AU · Devis incomplet puis corrigé · #158 · P0

Lot AU · dossier `D:\Codex-Semel\30-au-proformas` · branche locale
`qa/30-au-proformas` · base `cfa5231e`.

Recette **fictive** du parcours « devis à trois lignes dont une sans prix » :
le devis est enregistré incomplet, la validation et l'envoi sont refusés, le
prix manquant est saisi, la révision est publiée, l'ancienne révision est
refusée, une double acceptation ne produit qu'une seule commande.
Aucun envoi réel, aucun secret, aucune production, aucune base partagée.
Les dépendances du dépôt sont partagées : rien n'est réinstallé.

## 1. Fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `server/services/quote-three-lines-au.test.ts` | 2 contrôles sans base + 1 scénario PostgreSQL jetable |
| `docs/recette-AU.md` | cette fiche |

Aucun service, routeur, schéma, migration ni fichier partagé n'est modifié.

## 2. Commande et variable d'activation

```powershell
# 1) Base jetable semel_docs_test sur 127.0.0.1 (jamais une base partagée)
$env:DATABASE_URL   = 'postgres://postgres:<mot-de-passe-jetable>@127.0.0.1:<port>/semel_docs_test'
$env:DB_DRIVER      = 'tcp'
$env:NODE_ENV       = 'test'
$env:VDS_MAIL_ENABLED = 'false'     # transport e-mail coupé
$env:SEMEL_AU_TEST  = '1'           # active le scénario PostgreSQL
$env:JWT_SECRET     = '<aléatoire, non secret de production>'

# 2) Exécution
node node_modules/vitest/vitest.mjs run server/services/quote-three-lines-au.test.ts
```

- Variable d'activation : **`SEMEL_AU_TEST=1`** (même convention que
  `SEMEL_TRADE_TEST` de `trade-documents.test.ts`). Sans elle, le scénario
  PostgreSQL est sauté (`skipIf`) et seuls les 2 contrôles sans base tournent :
  le fichier reste vert en CI sans PostgreSQL.
- La base doit s'appeler **exactement** `semel_docs_test` et être joignable en
  `127.0.0.1` : le test le vérifie avant toute écriture et échoue sinon
  (`expect([url.hostname, url.pathname, VDS_MAIL_ENABLED])`).
- `VDS_MAIL_ENABLED=false` est vérifié de la même façon ; en plus, le test
  remplace `./vds-mail` (`localReady` → vrai, `submitLocal` → espion) et
  `./fcm` par des doubles : aucun SMTP, aucune notification push.
- La base peut être préparée comme dans
  `scripts/test-migration-upgrade.mjs` : un conteneur PostgreSQL 17 éphémère
  (`--tmpfs`, `127.0.0.1::5432`), migrations appliquées, puis
  `CREATE DATABASE semel_docs_test TEMPLATE semel_qa`. C'est ainsi que le
  scénario a été exécuté ici (conteneur supprimé ensuite).

## 3. Ce qui est vérifié

### 3.1 Sans base (2 contrôles)

| Cas | Constat |
| --- | --- |
| Prix manquant ou nul | `pricingError` refuse la liste à trois lignes dont une sans prix : « Prix unitaire manquant ou invalide pour AU-FIC-02. » (et la variante anglaise) ; un prix `0.00` ou illisible est traité comme manquant ; la liste corrigée passe |
| Offre sans prix côté client | le moteur (`buildInvoicePages`) liste les trois codes mais n'imprime **aucune** colonne ni montant de ligne : ni `12.50`, ni `8.00`, ni `4.00` ; seuls la devise et un sous-total à `0.00` restent |

### 3.2 Scénario PostgreSQL (`SEMEL_AU_TEST=1`)

Données fictives : dossier `DS-AU-<clé>`, client `SOCIÉTÉ FICTIVE AU`,
adresses `@example.invalid`, deux comptes fictifs (client et administrateur),
trois lignes `AU-FIC-01/02/03` (quantités 2, 1, 5 ; chemins stock, stock,
production), transport `2.00`, taxe `1.00`.

| Étape | Ce qui est vérifié |
| --- | --- |
| 1. Devis incomplet | Brouillon enregistré avec la 3e ligne à `0.00` (aucun tarif exploitable : `pricingError` et `offerPriceState` côté atelier) ; `validateOffer` (admin) **refusé** avec le message qui nomme `AU-FIC-03` ; `publishOfferValidated` **refusé** ; offre toujours `draft`, `validatedAt` nul, 3 lignes, aucune commande ; aucun PDF ni offre visible côté client |
| 2. Correction | Le prix est saisi sur la même révision (`4.00`) : même `offerId`, révision 1, sous-total `53.00`, total `56.00`, lignes `12.50 / 8.00 / 4.00` |
| 3. Validation et envoi | Rôle `user` refusé ; rôle `admin` accepté ; publication `sent: true` (espion SMTP) ; le PDF client existe (`%PDF-`) et, reconstruit depuis les lignes enregistrées, imprime les trois prix dont `4.00` |
| 4. Nouvelle révision | Correction après publication (`6.00`) → révision **2** (`offerId` distinct) ; validation + publication ; le PDF de la révision 2 porte `6.00` ; celui de la révision 1 est conservé à l'identique (sans le nouveau prix) ; statuts `superseded` / `published` ; aucune commande |
| 5. Ancienne révision refusée | `acceptOfferForCustomer` sur la révision 1 → refus « Cette version de l'offre a été remplacée… » ; acceptation par une autre adresse → « Offre introuvable. » |
| 6. Double acceptation | 2 acceptations concurrentes (`Promise.all`) + 1 rejeu : toutes `ok`, **une seule** sans `already`, une seule ligne d'audit `commercial_offer.accepted`, une seule création de commande, **une seule** commande en base (offre révision 2, `66.00`), 3 lignes `12.50 / 6.00 / 8.00`, chemins production/stock/stock ; toutes les décisions renvoient la même commande |
| 7. Côté client | `listDossiersForEmail` : dossier `ordered`, commande `66.00` à 3 lignes, offre révision 2 `accepted` ; l'espion SMTP compte exactement 2 envois (un par publication) |

## 4. Résultats obtenus

| Commande | Résultat |
| --- | --- |
| `node node_modules/vitest/vitest.mjs run server/services/quote-three-lines-au.test.ts` (sans drapeau) | 1 fichier, **2 passés, 1 sauté** |
| même commande avec `SEMEL_AU_TEST=1` sur `semel_docs_test` jetable (PostgreSQL 17, `127.0.0.1`) | 1 fichier, **3 passés** (deux exécutions successives) |
| `node node_modules/vitest/vitest.mjs run server/services/commercial-flow.test.ts server/services/commercial-pricing.test.ts server/services/commercial-line-decisions.test.ts client/src/pages/admin/AdminCommercialFlow.test.tsx` | 4 fichiers, **49 passés** |
| `node node_modules/typescript/bin/tsc --noEmit` | aucune erreur |

## 5. Limites et écarts constatés

1. **Ligne sans prix = `0.00` en base.** `commercial_offer_lines.unit_price` et
   `line_total` sont `NOT NULL` (migration `0122`) et le routeur
   (`offerLineInput.unitPrice: money`) comme l'atelier envoient un montant
   formaté. Un devis « sans prix » est donc stocké avec `0.00`, valeur que
   `pricingError` (serveur) et `linePriceState` (client, `AdminCommercialFlow.tsx`)
   traitent comme un prix manquant. Une chaîne vide n'atteint pas la base :
   `saveOfferDraft` échoue sur `invalid input syntax for type numeric: ""`
   (vérifié sur une base jetable). La variante « prix nullable » a aussi été
   essayée : le binding Drizzle envoie toujours `""` pour un prix vide, l'écart
   est donc dans la couche service, pas seulement dans le schéma.
2. **PDF sans prix.** Le contrôle §3.1 décrit le moteur sur un modèle où
   toutes les lignes sont sans prix ; ce cas n'est pas atteignable par le
   parcours actuel (une offre sans aucun prix n'est jamais publiée, et le PDF
   n'est généré qu'à la publication). Le PDF réellement servi au client est
   reconstruit ici depuis les lignes enregistrées (`offerModel`), pas relu
   octet par octet : le test vérifie que le PDF base64 commence par `%PDF-`.
3. **`semel_docs_test` n'est pas isolée entre deux exécutions** : le scénario
   crée un dossier et des comptes à clé aléatoire et ne supprime rien (la base
   jetable est abandonnée avec le conteneur). Aucune purge n'est faite, comme
   dans les scénarios `SEMEL_TRADE_TEST` existants.
4. **Pas de transport réel** : l'espion `submitLocal` confirme les envois ;
   un échec SMTP (statut `failed`, renvoi) n'est pas rejoué ici, il l'est par
   `trade-documents.test.ts`.
5. Le scénario ne couvre pas la décision par ligne (`declineOfferForCustomer`)
   ni les chemins `procurement` : hors périmètre de #158.

## 6. CI

Le scénario tourne dans `.github/workflows/ci.yml`, job `build-and-test`, pas
« AU three-line quote on disposable PostgreSQL 17 » (commit `07f30734`) :

- service `postgres:17-alpine` du runner, publié sur `127.0.0.1:55432`, données
  sur le tmpfs du runner (abandonnées avec la machine) ;
- `CREATE DATABASE semel_docs_test TEMPLATE semel_qa`, puis
  `node --import tsx scripts/migrate-catalogue-safely.mjs` sur cette base ;
- `vitest run --no-file-parallelism server/services/quote-three-lines-au.test.ts`
  avec `SEMEL_AU_TEST=1`, `VDS_MAIL_ENABLED=false`, `DB_DRIVER=tcp` et un
  `JWT_SECRET` de CI qui ne signe aucune session réelle.

Le pas n'utilise aucun secret, aucune base partagée et rien de la production.
Les identifiants du service sont fictifs et locaux au runner (voir le fichier
ligne 64 et suivantes).

## 7. Blocages

Aucun blocage pour brancher le test à la CI : sans `SEMEL_AU_TEST=1` il est
vert sans PostgreSQL ; avec le drapeau, il faut un PostgreSQL 17 local et la
base jetable `semel_docs_test` (voir §2).
