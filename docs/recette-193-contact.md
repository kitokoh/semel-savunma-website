# Recette 193 — Formulaire Contact (lot E)

Relevé du 2026-12-29, heure de Konya (Europe/Istanbul).

- Dépôt : `C:/Users/hp/semel-worktrees/qa-193-contact-e2e` (worktree existant du lot)
- Branche : `qa/193-contact-e2e`
- Révision testée : `e0027eb9` (parent `4c520e9d`, base `d9de060e` = `main`)
- Périmètre : `server/services/contact-e2e.test.ts` uniquement, +223 lignes
- Aucun `fetch`, aucun changement de branche, aucune copie du dépôt, aucun envoi externe,
  aucune donnée client, aucun secret, aucune publication.

## Ce qui a été fait

Ajout d'un fichier de test reproductible `server/services/contact-e2e.test.ts`
(21 cas, six groupes) et de deux libellés vérifiés dans les dictionnaires.

| Groupe | Ce qui est vérifié |
|---|---|
| Accusé localisé — six langues | `quoteMessage` produit `received` en `fr`, `en`, `tr`, `ru`, `uk`, `ar` : objet avec la référence, `lang` et `dir` corrects (`ar` → `rtl`), aucune donnée libre du formulaire dans le corps |
| Demande unique | `prepareMail` produit un Message-ID stable (`quote-<uuid>-receipt@semelsavunma.com.tr`) : un seul accusé pour une même demande |
| Panne puis reprise SMTP | échec → job relancé (`error_stage=stage`, `completed_at` nul) ; reprise → `receipt_at=now()` puis `completed_at=now()`, un seul envoi ; 7 échecs → échec définitif |
| Remontée admin | `sendQuoteNotification` remonte `not_configured` quand le SMTP local est absent : l'échec est exposé, jamais annoncé comme envoyé |
| Validation des pièces jointes | PDF canonique accepté, tout le reste refusé ; XLSX sûr accepté, `../evil.xlsx`, base64 invalide et hors ZIP refusés ; PDF incorrect refusé par `prepareMail` |
| Libellés du formulaire | 17 clés (`con.submit`, `con.sending`, `con.reset`, `con.required`, `con.errorGeneric`, `con.successBody`, `con.successRef`, `con.successStored`, `con.successMailed`, `con.name`, `con.email`, `con.message`, `con.productCode`, `con.quantity`, `con.country`, `con.company`, `con.phone`) présentes dans les six dictionnaires ; aucune locale ne recopie le français, sauf `con.email` (« E-mail »), identique par construction en anglais et en russe |

## Commandes exécutées

```bash
cd C:/Users/hp/semel-worktrees/qa-193-contact-e2e

./node_modules/.bin/vitest run server/services/contact-e2e.test.ts
# 1 fichier, 21 tests passés, 0 échec, 2,7 s

./node_modules/.bin/vitest run server/services/contact-e2e.test.ts server/routers.test.ts
# 2 fichiers, 94 tests passés, 0 échec, 27,9 s
```

`server/routers.test.ts` couvre `quotes.submit` (stockage, notification, quota,
rejeu idempotent) ; il est lancé ici comme contrôle de non-régression du lot.

## Preuves anonymisées

Aucune identité réelle, aucune adresse de client, aucun contenu de message réel.
Les identifiants sont des UUID de test (`aaaaaaaa-…`, `22222222-…`) et l'adresse
est `client@example.test`.

- Demande unique : rejeu du même `submissionId` → même référence `DEV-2026-AAAAAA`,
  `createQuote` appelé une fois, `kickQuoteMail` une fois, `sendQuoteNotification` une fois.
- Accusé localisé : `resultat = received`, `lang="fr" dir="ltr"` (et `dir="rtl"` en arabe),
  expéditeur `contact@semelsavunma.com.tr`, destinataire `client@example.test`.
- Message-ID : `<quote-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa-receipt@semelsavunma.com.tr>`.
- Panne / reprise : SQL de mise à jour vérifié (`error_stage=stage` puis
  `receipt_at=now()` et `completed_at=now()`), un seul appel de remise par tentative.
- Remontée admin : `emailSent: false`, `emailReason: "not_configured"`.

## Ce qui n'a pas pu être exécuté ici

1. **Recette navigateur à 360 et 1440 px** — aucun pilote installé : `playwright`,
   `puppeteer`, `jsdom` et `@testing-library` sont absents de `node_modules`
   (les binaires Chromium sont présents, sans bibliothèque de pilotage). Ne sont
   donc pas exécutés dans un vrai navigateur : le rendu aux deux largeurs, le
   parcours clavier (tabulation, focus du premier champ en erreur, `role="status"`
   et `role="alert"`), le préremplissage par `?ref=`, la case de consentement
   (`contactReceipt`, cochée par défaut) et le double clic sur le bouton d'envoi.
   Le verrou synchrone (`submitting.current`) et le `submissionId` sont couverts
   au niveau serveur (rejeu idempotent), pas au niveau du clic.
2. **SMTP local factice** — `VDS_MAIL_ENABLED` n'est pas défini et le socket
   `/run/semel-mail/smtp.sock` n'existe pas sur cet hôte : la panne et la reprise
   sont vérifiées sur la file durable (SQL reconstruit, remise injectée), pas sur
   un socket réel. Aucun courriel n'est parti, ni localement ni à l'extérieur.
3. **Libellés traduits** — la présence et la non-copie du français sont vérifiées
   par les dictionnaires ; la qualité de traduction des 17 libellés dans les six
   langues n'est pas réévaluée ici.

## À faire sur un poste équipé

1. Installer un pilote de navigateur (`@playwright/test`) et lancer la page
   Contact à 360 px puis 1440 px dans les six langues.
2. Parcourir le formulaire au clavier seul : tabulation, focus visible, erreurs
   annoncées, case de consentement atteignable.
3. Ouvrir `/contact?ref=DEV-2026-AAAAAA` et vérifier le préremplissage de la
   référence, puis un second clic sur « Envoyer la demande » : une seule demande.
4. Monter un SMTP local factice, couper le socket, soumettre, rétablir, vérifier
   l'accusé localisé et la remontée admin dans la boîte factice.

## Script Playwright (ajouté après le rapport initial)

`e2e/contact-193.spec.ts` (208 lignes, commit `90379551`) prépare la recette
navigateur : 38 cas — 6 langues × 2 largeurs (360 et 1440 px) × 3 parcours
(rendu sans débordement, clavier/consentement/double clic, panne puis reprise)
plus deux cas transverses (préremplissage par `?ref=`, validation avec focus).

- Aucun envoi externe : `page.route` intercepte `quotes.submit` et
  `quotes.deliveryStatus`, tout autre hôte est abandonné (`route.abort()`).
- Le pilote `@playwright/test` n'est pas installé dans le dépôt : le script est
  **écrit et syntaxiquement vérifié** (`esbuild` et `tsc --noEmit` passent), mais
  **jamais exécuté**. Il ne fait donc pas partie des preuves ci-dessus.
- Commande prévue sur un poste équipé, serveur de dev lancé (`npm run dev`) :

```bash
npx playwright test e2e/contact-193.spec.ts
```

## Blocages

- Recette navigateur non exécutable dans cet environnement (aucun pilote).
- SMTP local factice absent (`VDS_MAIL_ENABLED` non défini, socket absent) :
  seules la file durable et la remise injectée sont couvertes.
- Aucun envoi externe, conformément à la consigne.

## État Git

- Commits locaux, non poussés : `e0027eb9` et `4c520e9d`, tous deux avec `Refs #193`.
- Arbre de travail propre au moment de ce relevé ; le présent rapport est ajouté
  ensuite, à commiter par le responsable (ou par l'agent sur son accord).
- Ni push, ni PR, ni fusion, ni publication : le chef de projet relit et pousse.
