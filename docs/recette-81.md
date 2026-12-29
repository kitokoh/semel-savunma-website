# Recette #81 — Lot O · Confidentialité des tarifs

Branche locale : `qa/81-quote-price-boundaries`
Commit : `4b06299c50238c1dee0770e9f3def2ca20baaff6` (commit local, `Refs #81`, non poussé).
Fichier de tests dédié : `server/quote-confidentiality.test.ts`.
Aucun changement de code applicatif, de routeur partagé, de schéma ni de migration.

## Exécution finale (après commit)

```bash
# dossier de travail : D:/Codex-Semel/qa-81-quote-price-boundaries
node node_modules/vitest/vitest.mjs run \
  server/quote-confidentiality.test.ts \
  server/services/quote-mail.test.ts \
  server/commercial-flow-router.test.ts \
  server/services/commercial-flow.test.ts
# → 4 fichiers / 45 tests PASS

node node_modules/vitest/vitest.mjs run
# → 163 fichiers / 1279 PASS, 2 skipped (1281)

node node_modules/typescript/bin/tsc --noEmit
# → aucune erreur
```

## Périmètre

Vérifié par des tests de service, sans PostgreSQL réel, sans SMTP réel, sans donnée
client ni vraie adresse :

- deux clients fictifs (`.test`) : `Client Alpha Fictif <alpha.client@example.test>`
  et `Client Bravo Fictif <bravo.client@example.test>` ;
- deux profils internes fictifs : `Admin Fictif <admin.fictif@example.test>` et
  `Commercial Fictif <commercial.fictif@example.test>` ;
- panier de trois lignes (`NSN-100` pompe, `NSN-200` joint, `NSN-300` capteur) dont
  une sans tarif ;
- tarif daté (`valid_from` / `valid_until`), mélange de devises (`EUR`, `TRY`, `USD`) ;
- devis révisé (quantité et prix modifiés, nouvelle référence de fil) ;
- blocage de l'envoi incomplet et unicité après reprise ;
- aucun prix privé ni note interne dans les réponses client, notifications et PDF.

## Tests

```bash
# commande exécutée dans D:/Codex-Semel/qa-81-quote-price-boundaries
node D:/Codex-Semel/qa-98-client-apk-access/node_modules/vitest/vitest.mjs \
  run server/quote-confidentiality.test.ts
```

Le `node_modules` local de ce dossier est incomplet (liens pnpm non résolus) : vitest
est lancé depuis l'installation complète d'un autre dossier du même dépôt, sans
rien installer ni modifier dans le dépôt.

### Résultats

| Suite | Fichiers | Tests | Résultat |
|---|---|---|---|
| `server/quote-confidentiality.test.ts` | 1 | 10 | 10 passés |
| `server/services/quote-mail.test.ts` | 1 | 3 | 3 passés |
| `server/commercial-flow-router.test.ts` | 1 | 9 | 9 passés |
| `server/services/commercial-flow.test.ts` | 1 | 23 | 23 passés |

Total contrôlé : 45 tests passés, 0 échec, 0 test ignoré.

### Ce que couvre le fichier dédié

1. **Isolation des clients** — un devis part vers un seul destinataire ; le corps ne
   contient jamais l'adresse de l'autre client ni celle d'un profil interne.
2. **Panier de trois lignes dont une sans tarif** — le message reste en `waiting`,
   aucun prix partiel n'apparaît (ni `120.00`, ni `45.00`, ni ligne « Total »).
3. **Tarif daté** — un devis complet n'est rendu que lorsque chaque ligne possède un
   tarif valide pour la date et la devise applicables.
4. **Mélange de devises** — trois totaux distincts (`EUR`, `TRY`, `USD`), jamais un
   total unique mélangé.
5. **Devis révisé** — nouvelle quantité, nouveau prix, nouvelle référence de fil
   (`DEV-2026-BBBBBB`), aucune fuite vers l'autre client.
6. **Délai paramétrable** — bornes 1 à 30 minutes, défaut 5 à 10 minutes.
7. **Blocage de l'envoi incomplet** — `deliverNextQuote` ne remet pas de second
   e-mail client tant qu'une ligne reste sans tarif ; après reprise, un seul envoi.
8. **Unicité après reprise** — le `Message-ID` déterministe
   (`quote-<id>-reply@semelsavunma.com.tr`) est identique au premier envoi et à la
   reprise : pas de doublon de devis.
9. **PDF et notification** — l'offre publiée ne contient ni note interne ni coût
   interne, et la notification ne vise que le destinataire du dossier.
10. **Commande unique** — l'acceptation rejouée retourne la même commande
    (`idempotencyKey = offer:<id>`), une seule ligne dans `commercial_orders`.

## Preuves anonymisées

- Aucune adresse réelle : tous les domaines sont `.test` (RFC 2606).
- Aucune donnée client, aucun secret, aucune pièce jointe réelle.
- Le journal d'audit et les notifications sont contrôlés en mémoire ; aucune écriture
  en base ni envoi SMTP.
- Les seules valeurs privées utilisées sont fictives :
  `NOTE INTERNE FICTIVE — marge 38%, ne jamais montrer au client` et `77.00`.

## Limites et blocages

- **Pas de PostgreSQL réel** : la base est simulée en mémoire (comme dans
  `commercial-line-decisions.test.ts`). Les garanties d'unicité et de concurrence
  portées par les index (`commercial_orders_offer_uq`, `quote_requests_submission_key_uq`)
  ne sont pas exercées ici.
- **Pas de SMTP réel** : `submitLocal` est simulé ; le rendu final dans une boîte de
  test reste à faire (recette manuelle du commentaire #243).
- **Routeur partagé non touché** : `server/routers.ts` et
  `server/commercial-flow-router.ts` n'ont pas été modifiés ; les procédures
  `commercialFlow.*` et `quotes.*` sont couvertes par leurs tests existants, pas par
  ce fichier.
- **`node_modules` local incomplet** : `pnpm` n'est pas installé sur cette machine ;
  les tests ont été lancés avec le binaire vitest d'un autre dossier du dépôt.
- Aucun push, aucune PR, aucune fusion, aucune publication. Le chef de projet relit
  et pousse lui-même.
