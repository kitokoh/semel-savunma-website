# Recette 83 — Identité des courriels (lot K)

Deux boîtes fictives `info@example.test` et `contact@example.test` sur un pont
simulé (`SEMEL_MAIL_BRIDGE` pointé sur un socket inexistant, `node:http`
simulé). Aucun vrai courriel, aucun réglage DNS, aucun compte réel, aucun
identifiant.

Révision testée : `a5963f29` (branche `qa/83-mail-identities`, dossier
`D:/Codex-Semel/qa-83-mail-identities`).
Tests isolés : `server/mail-identites.test.ts` (3 cas, 3 verts),
`scripts/test_mail_bridge.py` (38 cas, 38 verts) et
`scripts/test_mail_identity_switch.py` (1 cas, 1 vert) — le deuxième couvre le
pont lui-même, simulé sans serveur externe. Les trois suites ont été relancées
sur cette révision : 3/3 verts, 38/38 verts et 1/1 vert.

Le pont, lui, n'est **pas** un serveur externe : c'est `scripts/mail_bridge.py`
dans ce dépôt, exécuté dans le conteneur `mailbox` et joint par socket Unix.
Son code n'a pas été modifié par ce lot : seuls les tests et cette recette
ont changé.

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

## Ce que le test de bascule vérifie (nouveau)

`scripts/test_mail_identity_switch.py`,
`test_bascule_identite_garde_expediteur_enveloppe_reponse_transfert_envoyes_pieces_apres_reconnexion`,
sur deux boîtes fictives `contact` (ancienne identité) et `info` (nouvelle) et
un relais SMTP simulé (`mail_bridge.Relay` remplacé par un mock ; aucun socket
ouvert, aucun courriel) :

| Étape | Vérifié |
|---|---|
| Message reçu | `client-fictif@example.test` écrit à `contact@…` ; `from`, `reply_to` et `message_id` lus sur l'en-tête |
| Réponse, ancienne boîte | `From: SEMEL Savunma <contact@semelsavunma.com.tr>`, `from_addr` = `contact@…`, `In-Reply-To` = `Message-ID` reçu |
| Réponse, nouvelle boîte | même fil traité par `info` : `From` et `from_addr` = `info@…`, `In-Reply-To` conservé, aucun `Reply-To` posé par le pont |
| Transfert | depuis `info` vers un tiers fictif, pièce PDF fictive dans le même message, `from_addr` = `info@…` |
| Reconnexion | base du pont fermée puis rouverte avant toutes les relectures |
| Envoyés après reconnexion | `contact` ne voit que sa ligne (`to` = client), `info` les siennes (`to` = client et tiers), aucun identifiant commun |
| Pièce jointe après reconnexion | retrouvée par `read` et `downloadAttachment` sur la seule boîte émettrice (nom, taille, mime, octets) ; `downloadAttachment` refusé depuis l'autre compte |
| Boîtes | le message reçu reste dans la seule boîte qui l'a reçu |

Commit du lot : `a5963f29` (branche `qa/83-mail-identities`, aucun push).

## Ce que le test ne peut pas prouver (et pourquoi)

Le pont qui écrit réellement les en-têtes `From`, `Reply-To`, l'enveloppe
SMTP et le dossier Envoyés est `scripts/mail_bridge.py`, présent dans ce dépôt
et exécuté dans le conteneur `mailbox`, joint par socket Unix. Le test
ci-dessus le couvre localement, avec un relais simulé. Ce qui reste hors de
portée d'un test : la version réellement déployée sur la VDS, le comportement
du vrai Postfix (réécriture d'en-tête, dossier Envoyés créé par la VDS), et
donc le diagnostic du mélange d'expéditeurs en production. Le pont lui-même
n'écrit aucun `Reply-To` (cf. plus bas) : la recette ne peut donc pas
constater un `Reply-To` « resté sur la boîte sélectionnée ».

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

Le seul endroit où un expéditeur peut être mélangé est le pont en production.
Son code est dans ce dépôt (`scripts/mail_bridge.py`), mais ce qui tourne sur
la VDS et ses journaux ne sont pas dans la recette : le test couvre le code
local avec un relais simulé, pas le déploiement. La recette se limite donc à
consigner le point de contrôle à faire sur la VDS, sans l'exécuter :

1. `dc ps mailbox` : le service tourne.
2. Dans l'administration → Messagerie, choisir `info`, envoyer à une boîte de
   test autorisée ; relever l'en-tête `From` et le dossier Envoyés de `info`.
3. Refaire avec `contact` ; vérifier que le message part de `contact` et
   n'apparaît que dans les Envoyés de `contact`.
4. Refaire une réponse depuis l'autre boîte : relever le `From` et l'enveloppe
   (SMTP `MAIL FROM` dans les journaux Postfix). Le pont n'écrit pas de
   `Reply-To` : seul `From`/enveloppe porte l'identité de la boîte, et c'est
   l'application qui choisit le destinataire.

Le protocole du pont est documenté dans `docs/messagerie-semel.md` (action
`list` sur `account` + `folder`). Le contrat d'appel de l'application est
`server/mailbox.ts` l. 74–120 (`local()`).

Ce que le pont fait et ne fait pas (lu dans `scripts/mail_bridge.py`) :

- `submit` construit `From` avec `formataddr(("SEMEL Savunma", account + DOMAIN))`
  et envoie avec `from_addr=account + DOMAIN` : l'identité est portée par le
  champ `account` reçu de l'application, jamais devinée. Le pont ne pose aucun
  en-tête `Reply-To` : une réponse garde l'identité de la boîte qui l'émet
  (`From` et enveloppe), et c'est l'application qui choisit le destinataire.
  En-têtes écrits : `From`, `To`, `Subject`, `Date`, `Message-ID`, et
  `In-Reply-To`/`References` si un fil est transmis — rien d'autre.
- Le pont n'écrit **aucun** fichier dans un dossier `Sent` : les « Envoyés »
  affichés viennent de la table `sent` (une ligne par envoi, filtrée par
  `account`), pas d'un Maildir. Un dossier `.Sent` présent sur la VDS reste
  donc hors du contrôle de ce test.
- Il n'existe pas d'action « archiver un message » : l'archivage porte sur le
  **contact** (`address_book.status = 'archived'`), pas sur le courrier.

## Commandes

```bash
cd D:/Codex-Semel/qa-83-mail-identities
node node_modules/vitest/vitest.mjs run server/mail-identites.test.ts
cd scripts && python -m unittest test_mail_bridge.MailTests.test_two_fictive_mailboxes_keep_their_identity_in_headers_envelope_reply_forward_and_archive
cd scripts && python -m unittest test_mail_bridge   # 38 cas, ~194 s sur ce poste
cd scripts && python -m unittest test_mail_identity_switch   # 1 cas, ~9 s
```

## Blocages

- Le test couvre `scripts/mail_bridge.py` avec un relais simulé ; le
  comportement du vrai Postfix et des journaux de la VDS reste à vérifier sur
  place, avec deux boîtes de test autorisées. Aucune action de production n'a
  été faite.
- Aucun courriel réel n'a été envoyé.
- Le dossier `qa-83-mail-identities` n'a pas de `node_modules` à lui : la
  commande vitest suppose `node_modules/vitest/vitest.mjs` résolu dans le
  dossier (lien ou installation locale), sinon `vitest/config` est introuvable.
- Le paragraphe « côté application, un seul chemin construit des en-têtes »
  cite `server/services/vds-mail.ts` (`prepareMail`) : ce chemin (devis,
  proformas, statuts de commande, bulletin de stock) n'est pas couvert par le
  test du lot, qui ne porte que sur `mailbox.send` et sur le pont. À vérifier
  séparément si le lot doit l'inclure.
