# Recette 83 — Identité des courriels (lot K)

Deux boîtes fictives `info@example.test` et `contact@example.test` sur un pont
simulé (`SEMEL_MAIL_BRIDGE` pointé sur un socket inexistant, `node:http`
simulé). Aucun vrai courriel, aucun réglage DNS, aucun compte réel, aucun
identifiant.

Révision testée : `ad36df71` (branche `qa/83-mail-identities`, dossier
`D:/Codex-Semel/qa-83-mail-identities`).
Tests isolés : `server/mail-identites.test.ts` (3 cas, 3 verts) et
`scripts/test_mail_bridge.py` (38 cas, 38 verts) — le second couvre le pont
lui-même, simulé sans serveur externe.

## Ce que le test vérifie

| Cas | Compte sélectionné | Attendu |
|---|---|---|
| Rédaction | `info` | le pont reçoit `action: "send"` avec `account: "info"` |
| Réponse à un message reçu | `contact` | `account: "contact"`, destinataire = adresse de la boîte qui a reçu, `messageId` = fil d'origine |
| Transfert | `info` | `account: "info"`, destinataire tiers, `messageId` conservé |
| Liste | `info` vs `contact` | chaque liste ne contient que les messages de sa boîte, jamais ceux de l'autre |
| Pièce jointe | `info` | la pièce part avec `account: "info"`, jamais avec l'autre |

## Ce que le test du pont vérifie (nouveau)

`scripts/test_mail_bridge.py`,
`test_two_fictive_mailboxes_keep_their_identity_in_headers_envelope_reply_forward_and_archive`,
sur deux boîtes fictives `info` et `contact` et un relais SMTP simulé
(`mail_bridge.Relay` remplacé par un mock ; aucun socket ouvert, aucun
courriel) :

| Étape | Vérifié |
|---|---|
| En-têtes | `From: SEMEL Savunma <info@semelsavunma.com.tr>` puis `<contact@…>` selon la boîte |
| Enveloppe SMTP | `from_addr` = l'adresse de la boîte choisie, `to_addrs` = le destinataire |
| Réponse | depuis la boîte qui a reçu, `In-Reply-To` = `Message-ID` du message reçu, `reply_to` lu sur l'en-tête |
| Transfert | depuis l'autre boîte, vers un tiers, `In-Reply-To` d'origine conservé |
| Envoyés | chaque boîte ne voit que ses lignes, toutes avec son adresse ; aucun identifiant commun |
| Archivage | `contactsUpdate status=archived` qualifie le contact, sans retirer aucun message d'une boîte |

## Ce que le test ne peut pas prouver (et pourquoi)

Le pont qui écrit réellement les en-têtes `From`, `Reply-To`, l'enveloppe
SMTP et le dossier Envoyés **n'est pas sur la VDS comme un service séparé** :
c'est `scripts/mail_bridge.py`, présent dans ce dépôt, exécuté dans le
conteneur `mailbox` et joint par socket Unix. Le test ci-dessus le couvre
localement, avec un relais simulé. Ce qui reste hors de portée d'un test :
le comportement du vrai Postfix (réécriture d'en-tête, dossier Envoyés créé
par la VDS), et donc le diagnostic du mélange d'expéditeurs en production.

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

Ce que le pont fait et ne fait pas (lu dans `scripts/mail_bridge.py`) :

- `submit` construit `From` avec `formataddr(("SEMEL Savunma", account + DOMAIN))`
  et envoie avec `from_addr=account + DOMAIN` : l'identité est portée par le
  champ `account` reçu de l'application, jamais devinée.
- Le pont n'écrit **aucun** fichier dans un dossier `Sent` : les « Envoyés »
  affichés viennent de la table `sent` (une ligne par envoi, filtrée par
  `account`), pas d'un Maildir. Un dossier `.Sent` présent sur la VDS reste
  donc hors du contrôle de ce test.
- Il n'existe pas d'action « archiver un message » : l'archivage porte sur le
  **contact** (`address_book.status = 'archived'`), pas sur le courrier.

## Commandes

```bash
cd D:/Codex-Semel/qa-83-mail-identities
node C:/Users/hp/semel-savunma-website/node_modules/vitest/vitest.mjs run server/mail-identites.test.ts
cd scripts && python -m unittest test_mail_bridge.MailTests.test_two_fictive_mailboxes_keep_their_identity_in_headers_envelope_reply_forward_and_archive
cd scripts && python -m unittest test_mail_bridge   # 38 cas, ~10 min sur ce poste
```

## Blocages

- Le code du pont (en-têtes, enveloppe, dossier Envoyés) n'est pas dans le
  dépôt : le diagnostic du mélange d'expéditeurs reste à faire sur la VDS, avec
  deux boîtes de test autorisées. Aucune action de production n'a été faite.
- Aucun courriel réel n'a été envoyé.
