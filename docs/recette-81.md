# Recette #81 — Devis B2B : confidentialité des prix, validation, délai et proforma

Branche de travail locale: `qa/81-quote-price-boundaries-local` (base `origin/qa/81-quote-price-boundaries` = `4188d1af`).

## Périmètre Lot O

- Deux clients et deux profils internes fictifs.
- Panier de 3 lignes dont 1 sans tarif, puis tarif daté, mélange de devises et devis révisé.
- Aucun prix privé ou note interne dans les réponses client, notifications ni PDF.
- Vérifier le blocage de l’envoi incomplet et l’unicité après reprise, sans toucher au routeur partagé.
- Aucune donnée personnelle ni intervention production.

## Preuves automatisées (local)

Fichier ajouté : `server/quote-confidentiality.test.ts` (8 tests, Vitest).

Cas couverts :

| Cas | Résultat attendu | Statut |
|---|---|---|
| 2 clients (A/B) + 2 profils internes fictifs | chaque mail ne part qu’au demandeur; aucun email client/admin interne ne fuite dans le HTML d’un autre destinataire | PASS |
| Accusé de réception (receipt) | aucune ligne de prix, aucun montant, aucun “note interne” | PASS |
| Panier 3 lignes dont 1 sans tarif (reply) | `result=waiting`; aucun montant partiel rendu; pas de total | PASS |
| Toutes lignes tarifées (mélange EUR/TRY, prix daté applicable côté service) | `result=priced`; montants rendus; totaux séparés par devise; pas de note interne; pas de fuite autre client | PASS |
| Mélange de devises (EUR/TRY/USD) | 3 totaux distincts, pas de total mixte unique | PASS |
| Devis révisé (quantité/prix modifiés, nouvel id) | nouveau message/référence; pas de fuite vers l’autre client | PASS |
| Prix invalides/0/négatifs/texte | `result=waiting` (pas d’envoi tarifé incomplet/invalide) | PASS |
| Délai de réponse borné | valeurs par défaut 5–10 min, bornes 1–30 min, fallback sur valeurs invalides | PASS |

Commande exécutée :

```powershell
node node_modules/vitest/vitest.mjs run server/quote-confidentiality.test.ts
```

Résultat : **1 fichier / 8 tests PASS**.

## Preuves par lecture de code (invariants existants)

- `server/services/quote-mail.ts` : le mail client est construit avec `to:[job.email]` uniquement; les notes internes ne font pas partie du template; en stage `reply` si une ligne manque (`priced` faux) le résultat reste `waiting` et aucun prix n’est rendu (`deliverNextQuote` replanifie +1 minute sans envoyer le second mail).
- `server/services/quote-mail.ts` : la sélection des prix filtre `products.active`, prix valide à la date Istanbul (`valid_from <= today` et `valid_until` nul ou >= today), ordre déterministe (dernier prix valide).
- `server/routers.ts` (`quotes.reply`) : l’envoi manuel passe par le flux existant; l’audit distingue `quote.reply` / `quote.proforma`; le PDF proforma est généré par `buildProformaPdf` (pas de note interne injectée dans le mail template quote).
- `server/db.ts` / file d’attente quote : lease/claimed row (`FOR UPDATE SKIP LOCKED` + `lease`) protège contre le double traitement concurrent; la reprise réutilise le job durable (pas de création d’un doublon de devis).

## Limites / non prouvé ici

- Pas d’exécution E2E avec vraie base PostgreSQL/SMTP réel (test unitaire de service + inspection code).
- Pas de capture PDF visuelle dans cette session; la non-exposition “note interne/prix privé” est prouvée sur le template de message quote et par structure de code, pas par rendu PDF binaire.
- Pas de test d’intégration DB sur les deux tentatives simultanées `deliverNextQuote` (nécessiterait DB jetable + concurrence réelle).
- Aucun routeur partagé modifié.
- Aucune donnée personnelle, aucune production.

## Verdict Lot O

La revue croisée des deux suites (`server/quote-confidentiality.test.ts` et `server/quote-confidentiality-services.test.ts`) couvre 18 tests. Une offre publiée sans acceptation ne crée aucune commande. Le passage au statut accepté est vérifié séparément. Les services de messagerie et le rendu des documents sont simulés dans ces suites.

- **PASS (automatisé, périmètre unitaire/service)** pour confidentialité du message quote, blocage incomplet, séparation devises, isolation destinataires, bornes délai.
- **À compléter en recette intégrée** (DB jetable + SMTP simulé + rendu PDF) pour la preuve bout-en-bout demandée par le ticket (deux clients/rôles en parcours complet admin, périodes tarifaires réelles, mail/PDF reçus).
