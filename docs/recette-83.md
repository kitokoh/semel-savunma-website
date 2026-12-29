# Recette 83 — Identité des courriels (lot K)

Deux boîtes fictives `info@example.test` et `contact@example.test` sur un pont
simulé (`SEMEL_MAIL_BRIDGE` pointé sur un socket inexistant, `node:http`
simulé). Aucun vrai courriel, aucun réglage DNS, aucun compte réel, aucun
identifiant.

Révision testée : `4ccf5591` (base de la branche `qa/83-mail-identities`).
Test isolé : `server/mail-identites.test.ts` (3 cas, 3 verts).

## Ce que le test vérifie

| Cas | Compte sélectionné | Attendu |
|---|---|---|
| Rédaction | `info` | le pont reçoit `action: "send"` avec `account: "info"` |
| Réponse à un message reçu | `contact` | `account: "contact"`, destinataire = adresse de la boîte qui a reçu, `messageId` = fil d'origine |
| Transfert | `info` | `account: "info"`, destinataire tiers, `messageId` conservé |
| Liste | `info` vs `contact` | chaque liste ne contient que les messages de sa boîte, jamais ceux de l'autre |
| Pièce jointe | `info` | la pièce part avec `account: "info"`, jamais avec l'autre |

## Ce que le test ne peut pas prouver (et pourquoi)

Le pont qui écrit réellement les en-têtes `From`, `Reply-To`, l'enveloppe
SMTP et le dossier Envoyés **n'est pas dans ce dépôt** : c'est le service
`mailbox` de la VDS, avec qui l'application parle par socket Unix. Ce que
l'application lui transmet est le champ `account` (`info` | `contact` |
`resend`) ; elle ne construit aucune adresse d'expéditeur pour ces deux boîtes.

Côté application, un seul chemin construit des en-têtes :

- `server/services/vds-mail.ts` (`prepareMail`) : `From: Semel Savunma <…>`,
  `Reply-To` (l'adresse commerciale `contact@semelsavunma.com.tr` ou le
  destinataire), `Message-ID`, `In-Reply-To`/`References` pour les fils. Utilisé
  par les devis, proformas, statuts de commande et le bulletin de stock — pas
  par `mailbox.send`.
- `server/mailbox.ts` (action `send`) : transmet `account`, `to`, `subject`,
  `body`, `messageId` éventuel et les pièces jointes. Pas de `From`, pas de
  `Reply-To` : ils sont posés par le pont.

### Diagnostic du « mélange des expéditeurs »

Le seul endroit où un expéditeur peut être mélangé est le pont VDS. Le dépôt
ne contient ni son code ni ses journaux ; la recette se limite donc à
consigner le point de contrôle à faire sur la VDS, sans l'exécuter :

1. `dc ps mailbox` : le service tourne.
2. Dans l'administration → Messagerie, choisir `info`, envoyer à une boîte de
   test autorisée ; relever l'en-tête `From` et le dossier Envoyés de `info`.
3. Refaire avec `contact` ; vérifier que le message part de `contact` et
   n'apparaît que dans les Envoyés de `contact`.
4. Vérifier `Reply-To` sur une réponse : il doit rester l'adresse de la boîte
   sélectionnée.

Le protocole du pont est documenté dans `docs/messagerie-semel.md` (action
`list` sur `account` + `folder`). Le contrat d'appel de l'application est
`server/mailbox.ts` l. 74–120 (`local()`).

## Commandes

```bash
cd C:/Users/hp/semel-worktrees/qa-83-mail-identities
node C:/Users/hp/semel-savunma-website/node_modules/vitest/vitest.mjs run server/mail-identites.test.ts
```

## Blocages

- Le code du pont (en-têtes, enveloppe, dossier Envoyés) n'est pas dans le
  dépôt : le diagnostic du mélange d'expéditeurs reste à faire sur la VDS, avec
  deux boîtes de test autorisées. Aucune action de production n'a été faite.
- Aucun courriel réel n'a été envoyé.
