# Recette EA · Offre automatique et proforma · #81 · P1

Lot EA · dossier `D:\Codex-Semel\equipe-janvier\EA` · branche locale
`lot/ea-proforma-automatique` · base `854f791e95d6f93a56f92c452f37d391be87e2c5`.

Recette **fictive** du chemin « deuxième réponse différée » : de la file
`quote_mail_queue` jusqu'au document archivé (proforma). Aucune écriture dans
la base partagée, aucun envoi réel, aucun secret, aucune production.
Transport factice + horloge simulée. Les dépendances du dépôt sont partagées
(jonction `node_modules` vers le dépôt principal) : rien n'est réinstallé.

## 1. Fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `server/services/quote-ea.test.ts` | 15 contrôles sans base, sans SMTP, horloge simulée |
| `scripts/test-quote-queue.mjs` | ajout du bloc `checkDeferredReplyCarriesProforma()` (base éphémère) |
| `docs/recette-ea.md` | cette fiche |

Aucun service d'envoi partagé (`quote-mail.ts`, `email.ts`, `document-mail.ts`)
n'est modifié. Aucun schéma, aucune migration, aucun routeur.

## 2. Commandes

```powershell
# Tests sans base (verts ici, aucune écriture, aucun réseau)
cd "D:\Codex-Semel\equipe-janvier\EA"
node node_modules/vitest/vitest.mjs run server/services/quote-ea.test.ts
node node_modules/vitest/vitest.mjs run server/services/quote-mail.test.ts `
  server/services/quote-ea.test.ts server/services/quote-three-lines-au.test.ts
```

```powershell
# Scénario PostgreSQL jetable (non exécuté ici : pas de base ni de Docker sur ce PC)
$env:DATABASE_URL = 'postgres://postgres:<mot-de-passe-jetable>@127.0.0.1:<port>/semel_qa'
$env:VDS_MAIL_ENABLED = 'false'
node scripts/test-quote-queue.mjs
```

- `scripts/test-quote-queue.mjs` exige `postgres://postgres:<48 hex>@127.0.0.1:<port>/semel_qa`
  et `VDS_MAIL_ENABLED=false` (garde en tête de fichier). **Non exécuté ici** :
  pas de `DATABASE_URL`, pas de conteneur, pas de Docker. Commande remise au PM.
- `quote-ea.test.ts` ne se connecte à rien : il n'importe ni `./_core/db` ni
  `./db`. Il lit les sources du dépôt et exerce les fonctions pures
  (`quoteMessage`, `quoteReplyDelayBounds`, `pricingError`, `acceptedOrderTotals`,
  `validPdf`, `turkeyToday`, `buildInvoicePages`).

## 3. Chemin réel suivi

1. `quotes.submit` → `createQuote` (transaction) → `quote_requests` + `quote_mail_queue`.
2. `deliverNextQuote` (`server/services/quote-mail.ts:111`) réclame le job
   (`FOR UPDATE SKIP LOCKED`), calcule `handled` depuis `status IN ('quoted','closed')`,
   `quotation_sent_at`, ou un audit `quote.reply`/`quote.proforma` avec `accepted='true'`.
3. Étape `receipt` : `quoteMessage` → accusé de réception, puis
   `stage='reply'`, `due_at = now() + randomInt(borne min, borne max)`.
4. Étape `reply` : `quoteMessage(job, prices)` lit les tarifs courants
   (`product_prices`, date commerciale `Europe/Istanbul`).
   - tous les tarifs présents → `result='priced'`, `deliver(message)` ;
   - un tarif manquant → `result='waiting'`, **aucun envoi**, `due_at = now()+1 min`.
5. `deliver` = `submitLocal` (SMTP local) ou un transport factice.
6. Côté atelier : `saveOfferDraft` → `validateOffer` (admin) → `publishOffer`
   (`offerPdf` + `documentProfile`) → `acceptOfferByToken` →
   `ensureOrderForAcceptedOffer` → `issueProforma` (`PF-<CMD-…>`).

## 4. Écarts constatés (vrais écarts, non contournés)

| # | Écart | Preuve |
| --- | --- | --- |
| 1 | `quotes.reply` accepte `pdf` **facultatif** : un montant peut partir sans proforma | `server/routers.ts:1164` — `pdf:z.string().max(2800000).refine(validPdf).optional()` |
| 2 | `sendCustomerQuotation` n'attache aucun PDF et ne trace aucune révision d'offre | `server/services/email.ts` — corps de la fonction sans `pdf` |
| 3 | `quote_mail_queue` / `deliverNextQuote` n'écrit **aucun document archivé** : ni `commercial_offers.pdf_base64`, ni `commercial_proformas` | `server/services/quote-mail.ts` ne cite aucune des deux tables |
| 4 | Le message `priced` ne nomme ni proforma ni révision | `quoteMessage` : sujet `… · DEV-…`, corps sans « proforma » ni « révision » |
| 5 | L'écran admin annonce le PDF comme facultatif | `client/src/pages/admin/AdminQuotes.tsx:351` — « Pro forma · PDF (≤ 2 MB) », champ non requis |
| 6 | La proforma n'existe qu'après une **commande**, jamais sur la réponse différée | `issueProforma` : « Commande introuvable. » ; `ensureOrderForAcceptedOffer` exige une offre acceptée |

Conséquence : aujourd'hui, la deuxième réponse différée est un **simple montant
HTML** (tableau de prix unitaires et de totaux), sans proforma ni numéro de
révision, et rien n'est archivé. La proforma n'apparaît qu'après acceptation
d'une offre commerciale, dans un autre parcours (`commercial-flow.ts`).

## 5. Ce qui est vérifié (15 contrôles, tous verts)

| Cas exigé | Contrôle | Constat |
| --- | --- | --- |
| Trois tarifs disponibles | `trois tarifs disponibles : la deuxième réponse porte les trois montants` | `result='priced'`, les trois codes et les trois montants (`12,50`, `8,00`, `4,00`) sont dans le HTML ; aucune mention « proforma » ni « révision » |
| Troisième tarif manquant | `troisième tarif manquant : la deuxième réponse reste en attente, aucun montant partiel` | `result='waiting'`, message d'attente « Vérification en cours », **aucun** montant, **aucun** envoi ; `pricingError` nomme `EA-FIC-03` |
| Validation manuelle entre deux envois | `validation manuelle entre deux envois : sans validation, la publication est refusée` | `publishOfferValidated` refuse une offre sans `validatedAt` ; le rôle non habilité est refusé par le service ; `issueProforma` exige une commande |
| Double tentative après panne | `double tentative après panne : le même message est rejoué sans doublon côté client` | même sujet, même corps, un seul message remis par le transport factice |
| Montant HTML sans proforma | `le champ PDF est facultatif côté admin`, `un PDF joint n'est accepté que s'il est un vrai PDF`, `l'écran d'administration annonce le PDF comme facultatif` | écart 1, 2, 5 confirmés ; `validPdf` refuse un faux PDF |
| Chaînon d'archive absent | `la file de devis n'archive aucun document : le chaînon manque` | écart 3 confirmé |
| Document sans révision | `le montant imprimé ne porte ni révision ni numéro d'offre` | `buildInvoicePages` : montants présents, aucun `Rév. n`, aucun `OFF-` |
| Langues FR/TR/EN/AR/RU/UK | `les six langues restent rendues avec la bonne direction` | `lang` correct, `dir="rtl"` pour `ar`, `dir="ltr"` sinon |
| Rôle admin | `la validation d'offre reste réservée au rôle admin` | `validateOffer` refuse `actorRole: "user"` ; routeur sous `adminProcedure` |
| Délai borné | `le délai de la deuxième réponse reste borné par les réglages` | `quoteReplyDelayBounds({})` = 300–600 s ; `15`/`20` = 900–1200 s |
| Proforma archivée | `la proforma est numérotée PF- et n'existe qu'après une commande` | `PF-${order.reference.replace(/^CMD-/,"")}` ; `commercial_proformas.pdf_base64` |
| Total retenu | `le total de commande ne compte que les lignes retenues` | sous-total 45,00 ; transport 2,00 ; taxe proratisée 0,85 ; total 47,85 |
| Validité en heure d'Istanbul | `la date de validité est évaluée en heure d'Istanbul` | 22:30 UTC le 7 → 8 à Istanbul |

## 6. Proposition de raccordement (à arbitrer par le PM)

Aucun fichier partagé n'est modifié dans ce lot. Trois points de couture, par
ordre de coût croissant :

1. **Garde d'envoi dans la file** (`server/services/quote-mail.ts`, `deliverNextQuote`) —
   avant `deliver(mail.message)` à l'étape `reply`, refuser l'envoi si
   `mail.result === 'priced'` et qu'aucune offre validée (`commercial_offers`
   `validated_at` non nul, `revision` connue) n'est rattachée à la demande.
   Effet : le montant HTML ne part plus seul ; la demande reste `waiting`.
2. **Jointure proforma** (`server/services/commercial-flow.ts` +
   `quote-mail.ts`) — créer l'offre (`saveOfferDraft`) depuis les lignes du
   job, la faire valider, puis passer `pdfBase64` de `publishOffer` dans
   `message.pdf` pour que `prepareMail` l'attache et que
   `commercial_offers.pdf_base64` l'archive.
3. **Rendu du message** (`server/services/email.ts`, `quote-mail.ts`) — nommer
   la proforma et la révision dans le sujet et le corps (`Proforma OFF-…-R1`),
   et rendre le PDF obligatoire dans `quotes.reply` (`refine` non optionnel).

Les points 1 et 3 touchent des services d'envoi partagés : ils sont donc
**hors périmètre de ce lot** et remis au PM.

## 7. Limites et tests ignorés

- `scripts/test-quote-queue.mjs` : **non exécuté** ici (pas de base
  PostgreSQL jetable, pas de Docker). Le bloc `checkDeferredReplyCarriesProforma()`
  ajouté est **volontairement en échec** : il fixe le comportement attendu
  (proforma + révision + PDF archivé) tant que le raccordement n'est pas fait.
  C'est un test rouge documenté, pas une régression.
- `server/services/quote-three-lines-au.test.ts` : 1 scénario PostgreSQL
  **sauté** (`SEMEL_AU_TEST` non défini) ; les 2 contrôles sans base passent.
- `quote-ea.test.ts` vérifie des **sources** pour les points de couture
  (présence de `validatedAt`, absence de `commercial_offers` dans la file) :
  c'est volontaire — le service n'est pas importable sans base réelle
  (`./_core/db` valide `DATABASE_URL` au chargement). Ces contrôles se
  casseront dès que le raccordement changera ces fichiers : ils servent de
  garde-fous de non-régression.
- Aucun test clavier ni rendu 360/1440 px : le périmètre ne touche aucun écran
  (seul un fichier de test et un script sont ajoutés). La vérification visuelle
  de `AdminQuotes.tsx` reste à faire côté PM, sur le champ « Pro forma · PDF ».

## 8. Preuves anonymisées

```
RUN  v4.1.12 D:/Codex-Semel/equipe-janvier/EA

 Test Files  1 passed (1)
      Tests  15 passed (15)
   Duration  6.20s

RUN  v4.1.12 D:/Codex-Semel/equipe-janvier/EA
 Test Files  3 passed (3)
      Tests  21 passed | 1 skipped (22)
```

- Adresses utilisées : `client-fictif@example.invalid`, `semel@example.invalid`
  (domaine `.invalid`, aucune donnée client).
- Références : `DEV-2027-<6 hex>`, `EA-FIC-01/02/03`, `SOCIÉTÉ FICTIVE EA`.
- Aucun message réel : le transport est `vi.fn()`, la file n'est jamais appelée.
- Aucune écriture : `quote-ea.test.ts` n'importe pas la couche base.

## 9. État du dépôt

- Branche : `lot/ea-proforma-automatique` (locale, non poussée).
- Base : `854f791e95d6f93a56f92c452f37d391be87e2c5`.
- `node_modules` : jonction vers `C:\Users\hp\semel-savunma-website\node_modules`
  (ignorée par `.gitignore`, non commitée) — aucune installation.
- Aucun push, aucune fusion, aucune suppression de branche : revue finale et
  push groupé réservés au PM.
