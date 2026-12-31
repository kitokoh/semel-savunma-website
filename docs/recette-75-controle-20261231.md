# Contrôle #75 · #141 — notifications sur appareils, suivi des remises

Branche locale : `qa/30-bv-notifications-mobile` — dossier
`D:/Codex-Semel/30-bv-notifications-mobile` — base vérifiée
`0c1a62c29f0784fd88a6a1a71e3933fb5114dc86`. Aucun push, aucune publication,
aucune fusion, aucun ticket fermé, aucune donnée réelle modifiée.

Tout ce qui suit est **simulé** (données fictives `example.invalid`,
`DOS-2026-*`, `fid-appareil-test-0001`). **Aucun appareil Android de test
autorisé n'était connecté** : la réception réelle, l'ouverture du dossier et
les délais restent **non mesurés**.

## 1. Ce qui a été corrigé (écart confirmé)

### 1.1 `mobile/lib/dossier_notification.dart` — cible confondue entre tables

`consume()` comparait la cible à la fois à `row['id']` (dossier) et à
`row['order']['id']` (commande), sans retenir de quel champ la cible venait.
Un événement portant `dossierId` pouvait donc ouvrir le dossier d'une autre
commande, et une facture portant `orderId` ouvrait un dossier si les deux
UUID coïncidaient (unique par table, pas entre tables). `recordTap` ne
distinguait pas non plus `order_step` (dossier) d'une facture (commande) et
ne rognait pas les espaces.

Correctif : la nature du champ porteur (`orderId` → commande, `dossierId` →
dossier) est conservée jusqu'à la résolution ; `orderId` est prioritaire
quand les deux sont présents ; la comparaison se fait **uniquement** dans la
table d'origine ; la cible est rognée.

Conséquence assumée : `order_step` émis par `order-flow.ts` (parcours
commande client) porte `orderId = customerOrders.id`, qui n'existe pas dans
`commercialFlow.mine` (dossiers commerciaux) → aucun dossier ne s'ouvre par
coïncidence. Le parcours commercial (`commercial-flow.ts`, `dossierId`) route
vers le bon dossier.

Tests ajoutés : `mobile/test/dossier_notification_test.dart` (cible dossier
jamais comparée à une commande, cible commande jamais comparée à un dossier,
les deux champs présents → commande prioritaire). Test existant
`client_notification_x_test.dart` mis à jour (l'ancienne limite documentée
devient un comportement attendu).

### 1.2 Points vérifiés sans écart

| Point | Constat |
|---|---|
| Identifiant absent | `recordTap` sans `dossierId`/`orderId` → aucune cible (`dossier_notification_test`) |
| Ambigu | deux lignes correspondent → `consume()` renvoie `null` |
| Invalide | type non chaîne, blanc, `kind` inconnu → `null` |
| Étranger | cible absente de `mine` (autre compte) → `null` |
| Doublon | même `messageId` → une seule ouverture ; `consume()` ne rend la cible qu'une fois |
| Changement de compte | `unbind()` vide `latestMessage`, `dossierTap.clear()`, désinscrit le FID ; `_notify` ignore tout message sans session (`fcm_session_75_test`) |
| Consentement | `marketingConsent`/`setMarketingConsent` (serveur, `client-push.test`) + case décochée par défaut, révocable (mobile `client_inbox_test`, web `ClientNotificationBell`) |
| Prérequis | `registerPushDevice` refuse `stock` sans rôle magasin et `client` pour un admin (`routers.test`), audience = `push_subscriptions.enabled` **et** `marketing_consent` **et** appareil `client` |
| Aperçu + confirmation | `PushCenter` : bouton « Aperçu » puis « Confirmer l'envoi » ; `send.isIdle` empêche un second envoi ; `claim` sur l'id du dispatch → `CONFLICT` au doublon |
| Brouillons | **absents** : aucun état `draft` ni enregistrement de brouillon (`push_dispatches.status` = scheduled/pending/accepted/partial/failed/ineligible/cancelled) |
| Programmation | `campaign` refuse une date passée, la file retire une campagne de plus de 24 h, `scheduled()` liste les restantes, `cancel` par l'auteur |
| Modèles multilingues | **absents** : un seul `title`/`body` par envoi ; la langue du client n'est utilisée que par les contenus métier (`fcm.ts`) |
| Liens produits | `productCode` validé actif et affiché dans l'aperçu ; pas de lien profond dans la notification mobile |
| Reprises | un dispatch `pending` dont le résultat est inconnu n'est **jamais rejoué** (garde `busy` + statut) ; pas de reprise manuelle |
| Rapports | `history` = 30 derniers envois avec `accepted`/`failed`/`receivedAt`/`openedAt` par destinataire ; `devices` = agrégats par app/rôle sans jeton |
| Assistance à la rédaction (#141 P2) | **absente** |

## 2. Recette sur appareils — ce qui reste à faire

Non exécutée : aucun téléphone autorisé connecté, aucun projet Firebase
réel, aucune campagne réelle.

| Appareil | Application | Scénario | Résultat |
|---|---|---|---|
| A | Client | Premier plan, arrière-plan, fermée, retrait permission, déconnexion, reconnexion | **Non exécuté** |
| B | Stock | Idem + diagnostic admin | **Non exécuté** |

Protocole : `docs/recette-75.md`, fiche : `docs/recette-75-fiche-releve.md`.
À relever pour chaque essai : envoi, acceptation Firebase, réception,
ouverture, heure UTC, bon dossier. Aucun identifiant privé dans la preuve.

## 3. Commandes et résultats

- `node node_modules/vitest/vitest.mjs run server/client-push.test.ts` → 20/20
- `flutter test --no-pub test/dossier_notification_test.dart test/fcm_session_75_test.dart test/client_inbox_test.dart` → 14/14 (avant correctif) ; relance après correctif : voir journal de session
- Aucune base de test partagée (port 3110) n'a été utilisée ; aucun test n'écrit en base.
