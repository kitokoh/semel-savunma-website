# Recette V · Documents internationaux · #200 · P1

Dossier : `D:\Codex-Semel\30-v-documents-export`
Branche : `qa/30-v-documents-export`, créée depuis le commit `1e369054`
(revue #271, `test(distributeur): prouver l'exclusivité de zone et la recette lot P (#165)`).
Aucun push, aucune fusion, aucun déploiement, aucun envoi réel, aucune base de
production, aucun secret. Données fictives uniquement (`@exemple.invalid`,
montants inventés, sociétés « FICTIVE »).

## 1. Périmètre

Vérifier, sur le code existant et sans le modifier :

1. deux signataires distincts et l'isolement de leurs marques ;
2. inclusion ou omission de leur propre signature et de leur cachet ;
3. absence de fuite entre comptes (profil signataire, documents archivés) ;
4. pays vendeur et pays acheteur imprimés ;
5. devise et cohérence des totaux ;
6. distinction **Proforma Invoice**, **Commercial Invoice** et **Packing List**
   sans prix.

Le lot ne modifie aucun service ni aucun fichier partagé : seul un nouveau
fichier de test et ce document sont ajoutés. Les écarts constatés sont
consignés en §5, sans correction.

## 2. Fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `server/services/trade-documents-v.test.ts` | 20 contrôles unitaires et statiques + 1 scénario PostgreSQL jetable (sauté par défaut) |
| `docs/recette-V-200.md` | Ce document |

Fichiers lus pour la revue statique (non modifiés) :
`server/services/trade-profile.ts`, `server/services/invoice-pdf.ts`,
`server/services/packing-list.ts`, `server/services/commercial-flow.ts`,
`server/services/order-flow.ts`, `server/services/document-mail.ts`,
`server/commercial-flow-router.ts`, `server/permissions.ts`,
`shared/documentCopy.ts`, `client/src/pages/admin/cms/DocumentSettings.tsx`,
`client/src/pages/admin/AdminCommercialFlow.tsx`.

## 3. Ce qui est vérifié par les tests

### 3.1 Deux signataires, signature et cachet (unitaires, sans base)

- `selectMarks` n'appose que les marques du signataire passé : A (marque
  grise) et B (marque foncée) ne se mélangent jamais ; les deux profils
  diffèrent par nom, fonction et image.
- Le choix explicite à l'émission (`{signature, stamp, request}`) inclut ou
  omet signature et cachet ; les quatre combinaisons sont couvertes et
  `buildInvoicePages` produit 2, 1 ou 0 blocs `mark` selon le cas.
- Sans marque, la mention « Signataire habilité » n'est pas imprimée.
- Le réglage par type de document (`byType`) s'applique : cachet coupé sur la
  proforma de A, tout coupé sur le colisage de A, signature + cachet sur la
  facture commerciale de B, rien par défaut pour B. Un type sans réglage
  retombe sur le défaut global. Un choix explicite l'emporte sur le type.
- `normalizeMarks` refuse un PNG, une chaîne forgée ou un JPEG non conforme
  (en-tête `FF D8`, décodage, dimensions 4–800 × 4–400, poids).
- Le PDF avec marques reste valide (`validPdf`) et plus lourd que le PDF sans
  marques ; aucune signature cryptographique n'est produite (constat, §5.6).

### 3.2 Pays vendeur et acheteur, devise, totaux (unitaires, sans base)

- La facture proforma imprimée porte « Pays d’origine · Türkiye » et
  « Pays de destination · Algérie » ; le pays vendeur n'est pas répété dans le
  panneau émetteur (son adresse se termine par « Türkiye »).
- Sans `origin` dans le profil, aucune ligne « Pays d’origine » n'est imprimée ;
  la destination reste affichée.
- Totaux en centimes entiers : `offerTotals` redonne le sous-total et le total
  du jeu de données ; sous-total = somme des lignes ; total = sous-total +
  transport + taxe (`615.84` = `590.84` + `25.00` + `0.00`).
- Devise affichée avec le total (`615.84 EUR`, `615.84 USD` pour une facture
  commerciale en dollars) ; sans `totalAmount`, la devise seule est affichée,
  aucun total inventé ; sans devise, ni code devise ni libellé « Devise ».

### 3.3 Proforma, Commercial Invoice, Packing List (unitaires, sans base)

- Titres distincts en français et en anglais : `FACTURE PROFORMA`,
  `FACTURE COMMERCIALE`, `LISTE DE COLISAGE`, `PROFORMA INVOICE`,
  `COMMERCIAL INVOICE`, `PACKING LIST`. Les quatre libellés partagés
  (`docTypeCopy`) sont distincts dans les six langues.
- Le colisage ne porte ni « Conditions de paiement », ni « Banque », ni
  « Valable jusqu’au », ni prix, ni montant, ni code devise, ni bloc
  signataire ; seul le comptage « Total des articles » porte le mot « Total ».
- `invoiceFilename` : `proforma-…`, `commercial-invoice-…`, `quotation-…`
  selon le préfixe (`PF-`/`PRO-`, `FAC-`, `OFF-`) ; le colisage garde son
  propre nommage `packing-list-…` dans `packing-list.ts`.
- Le colisage du parcours historique (`packingDocument`) ne transmet ni prix
  ni total au PDF ; la devise reste dans les données source, sans effet au
  rendu.

### 3.4 Isolement des comptes et points de passage (statique, sans base)

- La clé du profil signataire est construite côté serveur :
  `trade.signer.${owner}` ; le routeur tire l'émetteur de la session
  (`ctx.user.id`) et n'accepte aucune entrée d'identité sur `mySigner` /
  `saveMySigner`. Le profil société (`trade.company`) est réservé à
  `superAdminProcedure` (`SUPER_ADMIN_ID`).
- Le choix transmis est un triplet booléen strict (`markChoices.strict()`) :
  aucune image ni identifiant de signataire tiers n'est accepté.
- Chaque émission (offre, proforma, colisage) appelle
  `documentProfile(input.actorId, marks, type)` : l'émetteur est l'acteur de
  l'appel.
- L'acceptation client n'injecte que les images du client, après
  `normalizeMarks`, et seulement si l'offre invite à signer
  (`requestCustomerMark`).
- Les téléchargements clients comparent l'adresse de session, sans tenir
  compte de la casse, pour l'offre, la proforma et le colisage ; le colisage
  vérifie aussi que le destinataire archivé est bien le client.
- Les tests existants de `trade-documents.test.ts` (base jetable, `SEMEL_TRADE_TEST=1`)
  couvrent le reste : lecture d'un compte sans profil = pas de marque, colisage
  d'un autre client = `null`, offre d'un autre courriel = `null`.

## 4. Scénario PostgreSQL jetable (sauté par défaut)

`it.skipIf(process.env.SEMEL_TRADE_V !== "1")` dans
`server/services/trade-documents-v.test.ts` :

- exige `DATABASE_URL` sur `127.0.0.1` avec la base `semel_v_docs_test`
  (jamais une base partagée), `DB_DRIVER=tcp`, `VDS_MAIL_ENABLED=false` ;
- crée deux comptes `qa-v-a-…@exemple.invalid` / `qa-v-b-…@exemple.invalid`,
  enregistre les profils A et B via `saveOwnSigner` ;
- vérifie `readOwnSigner` par compte (marques propres, aucun `byType` hérité),
  un compte sans profil, `documentProfile` par type (A : signature sans cachet
  sur la proforma ; B : rien sur la proforma), l'absence croisée des images
  dans le profil de l'autre compte, et le chiffrement au repos dans
  `integration_settings` (`secret_ciphertext` sans `data:image/jpeg`).

Non exécuté dans cette session : voir §6.

## 5. Écarts et fonctionnalités absentes (constatés, non corrigés)

1. **Pays vendeur non renseigné.** `readTradeCompany()` retourne, sans ligne
   `trade.company`, le profil de repli : `country = "Türkiye"`, `origin = ""`.
   Le panneau émetteur n'imprime pas de pays (l'adresse de `COMPANY` se
   termine par « Türkiye »), mais la ligne « Pays d’origine » reste vide. Un
   pays vendeur saisi dans le profil société remplace ce repli ; la valeur
   par défaut « Türkiye » est codée dans `trade-profile.ts`.
2. **Pays acheteur optionnel.** `customerCountry` est `nullish()` dans le
   routeur et dans le schéma ; sans saisie, aucune destination n'est imprimée
   et la ligne « Pays de destination » disparaît (pas de mention « — »).
   Le bloc colisage, lui, affiche « — » pour les champs absents.
3. **Pays vendeur dans le panneau émetteur.** Le pays n'est imprimé que si
   l'adresse ne se termine pas déjà par le pays ; une adresse qui ne finit pas
   par le pays affiche donc le pays sur une ligne séparée (doublon possible
   avec l'adresse).
4. **Devise.** La devise vient de la commande / de l'offre (`EUR`, `TRY`,
   `USD`, `GBP` selon le routeur) ; aucun contrôle de cohérence entre la devise
   de la commande et celle de l'offre ou de la proforma n'est fait au moment
   de l'émission (elles sont recopiées). Le colisage reçoit la devise mais ne
   l'imprime pas.
5. **Totaux.** Le PDF imprime le sous-total, le transport, la taxe et le total
   tels que fournis par le service ; il ne recalcule pas. La cohérence repose
   sur `offerTotals` / `acceptedOrderTotals` (centimes entiers, testés). Pour
   la proforma `issueProforma`, la taxe est proratisée si la commande ne
   retient qu'une partie des lignes ; le total imprimé est `subtotal +
   shipping + tax` recalculé à l'identique. Aucun contrôle d'arrondi devise
   (ex. TRY sans décimale) : tous les montants sont à deux décimales.
6. **Pas de signature cryptographique.** Le « cachet » et la « signature » sont
   des images JPEG (`addImage`) ; aucun champ `/Sig`, aucun certificat, aucun
   horodatage qualifié. La preuve d'intégrité repose sur l'archivage du PDF
   (`pdfBase64`) et le journal d'audit. C'est un constat, pas une garantie
   d'authenticité juridique.
7. **Cachet du client sur l'acceptation.** `acceptedCopy` ajoute une page
   d'acceptation avec les images du client uniquement si l'offre porte
   `requestCustomerMark` ; les images du vendeur ne sont jamais ré-imprimées.
   En revanche, `acceptedCopy` n'est appelé que pour les offres du parcours
   unifié (`commercial-flow.ts:1014`) ; la proforma du parcours historique
   (`order-flow.ts`, `signProforma`, ligne 478) n'ajoute aucune page ni marque
   du client : seuls `signedAt`, `signedName` et l'adresse IP sont enregistrés.
8. **Nommage des fichiers.** `invoiceFilename("PRO-…")` (proforma du parcours
   historique `order-flow`) est classé `proforma-PRO-….pdf` ; le numéro
   `PRO-` n'est pas distingué d'un `PF-` du parcours unifié. Le renommage
   `commercial-invoice-…` ne s'applique qu'au préfixe `FAC-`.
9. **Libellé « facture » pour une proforma.** L'ADR 0002
   (`docs/adr/0002-facturation-et-paiement-beta.md`, ligne 109) signale encore
   `facture-…pdf` pour une proforma ; le code actuel produit `proforma-…`
   (corrigé depuis). Aucun test ne verrouille ce point en dehors du présent
   fichier.
10. **Document « Packing List » sans prix.** Le colisage n'affiche ni prix ni
    devise ; il conserve en revanche le libellé « Total des articles » (comptage
    de quantités) et les pieds de page fiscaux de la société (bureau des
    impôts, N° fiscal, NCAGE, adresse). Ce n'est pas un prix, mais ce n'est pas
    un document neutre pour autant.
11. **Absence de « Commercial Invoice » fiscale.** Le parcours unifié
    (`commercial-flow`) n'émet que des proformas (`PF-`) et des offres ; la
    facture commerciale (`FAC-`) n'existe que dans `order-flow` via e-Fatura
    (`issueEfatura`). Le titre `COMMERCIAL INVOICE` est donc produit par le
    moteur PDF mais son émission est conditionnée à l'e-Fatura (hors périmètre
    de ce lot, non testée ici).
12. **Pas de contrôle des rôles sur le choix de marques.** `markChoices` est
    accepté sur les routes admin d'émission ; un admin peut désactiver la
    signature/cachet de son propre profil au moment d'émettre, sans journal
    dédié du choix (l'audit consigne l'action, pas le triplet de marques).
13. **Langue du document.** Le titre et les libellés suivent la langue du
    dossier (`locale`), mais le pied de page légal reste en langue du document
    (libellé fiscal) ; aucune vérification de parité des six langues pour les
    nouveaux libellés de documents internationaux (hors `documentCopy`, déjà
    couvert par les tests i18n existants).

## 6. Outils, commandes et résultats

Outils présents : Node `v26.14.0`, `vitest` 4.1.12 (via le lien
`node_modules` → `D:\Codex-Semel\semel-savunma-website\node_modules`, ignoré
par Git), Docker 29.10.1 avec l'image `postgres:17-alpine`.

Contrainte d'environnement : ce dossier n'a pas de `node_modules` propre et
`client/public/images/logo-semel-mark.png` est absent du dossier (ignoré par
Git). Le lien de `node_modules` et la copie de ce logo ont été ajoutés
localement, hors commit, pour exécuter les tests ; `git status` ne montre que
les deux fichiers du lot.

Commandes exécutées (depuis la racine du dossier) :

```bash
node node_modules/vitest/vitest.mjs run server/services/trade-documents-v.test.ts
node node_modules/vitest/vitest.mjs run server/services/trade-documents-v.test.ts \
  server/services/invoice-pdf.test.ts server/services/commercial-flow.test.ts \
  server/services/commercial-line-decisions.test.ts
node node_modules/vitest/vitest.mjs run server/services/trade-documents.test.ts \
  server/services/trade-documents-v.test.ts server/services/quote-pdf-81.test.ts \
  server/services/document-validity.test.ts
```

Résultats :

| Commande | Fichiers | Tests |
| --- | --- | --- |
| `trade-documents-v.test.ts` seul | 1 | 20 passés, 1 sauté (scénario base) |
| + `invoice-pdf`, `commercial-flow`, `commercial-line-decisions` | 4 | 63 passés, 1 sauté |
| + `trade-documents`, `quote-pdf-81`, `document-validity` | 4 | 39 passés, 3 sautés |

Les 3 tests sautés sont les scénarios PostgreSQL conditionnés par
`SEMEL_TRADE_TEST` / `SEMEL_TRADE_V` (non exécutés ici).

**Blocage rencontré** : le conteneur `postgres:17-alpine` jetable n'a pas fini
son initialisation dans le délai imparti (`pg_isready` sans réponse ; logs
d'initialisation tronqués) ; les commandes `docker ps` suivantes ont expiré.
Le scénario PostgreSQL de §4 et les tests `SEMEL_TRADE_TEST=1` n'ont donc pas
été rejoués. Aucune conclusion n'est tirée de ces scénarios non exécutés.

## 7. Limites

- Les contrôles statiques lisent le source ; ils ne remplacent pas une
  exécution du routeur ni une vérification visuelle du PDF.
- Le rendu arabe (RTL) n'est pas vérifié au-delà des libellés partagés.
- Les montants sont supposés à deux décimales (convention du dépôt) ; aucune
  devise sans décimale n'est testée.
- Les profils signataires sont stockés chiffrés dans `integration_settings`
  (AES-GCM dérivé de `JWT_SECRET`) ; la rotation de cette clé rendrait les
  profils illisibles (comportement existant, non testé ici).
- Aucun vrai cachet, aucune image de cachet réelle n'est utilisée : les marques
  sont des aplats JPEG générés dans le test.
