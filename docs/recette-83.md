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

### Bloc de commandes prêtes à coller — relevés 1 et 5

Les deux relevés qui ne consomment aucun envoi : état du service et du socket,
puis dossier Envoyés réel. À coller tel quel dans une session shell sur la VDS,
depuis le répertoire de la version active (celui qui contient
`docker-compose.production.yml` et `.env`). Lecture seule : aucune commande
n'écrit, ne redémarre ni n'envoie quoi que ce soit.

```bash
set -u
dc() { docker compose --project-name semel --env-file /opt/semel/.env -f docker-compose.production.yml "$@"; }

# --- Relevé 1 : état du service et du socket -------------------------------
echo '== 1. conteneur =='
dc ps mailbox

echo '== 1. socket systemd =='
systemctl is-active semel-mail.socket

echo '== 1. relais SMTP (NOOP, aucun envoi) =='
curl -q --noproxy '*' --max-time 8 --unix-socket /run/semel-mail/smtp.sock --request NOOP smtp://localhost; echo " rc=$?"

echo '== 1. image mailbox =='
docker image inspect --format '{{.Id}}' "$(dc images -q mailbox)" 2>&1

echo '== 1. health du pont =='
dc exec -T app node --input-type=module <<'JS'
import http from "node:http";
const req = http.request({socketPath: process.env.SEMEL_MAIL_BRIDGE, method: "HEAD", path: "/health"},
  res => { console.log("health", res.statusCode); });
req.on("error", e => { console.log("health erreur", e.message); process.exitCode = 1; });
req.end();
JS

# --- Relevé 5 : dossier Envoyés réel (Maildir + volume) ---------------------
echo '== 5. Maildir dans le conteneur =='
dc exec -T mailbox sh -c 'for a in info contact; do for d in /mail/$a /mail/$a/.Sent /mail/$a/.Sent/new /mail/$a/.Sent/cur /mail/$a/new /mail/$a/cur; do if [ -d "$d" ]; then printf "%s %s fichiers\n" "$d" "$(ls -1A "$d" 2>/dev/null | wc -l)"; else printf "%s absent\n" "$d"; fi; done; done'

echo '== 5. Maildir sur l hote =='
for a in info contact; do for d in /var/vmail/semel/$a /var/vmail/semel/$a/.Sent /var/vmail/semel/$a/.Sent/new /var/vmail/semel/$a/.Sent/cur; do if [ -d "$d" ]; then printf '%s %s fichiers\n' "$d" "$(ls -1A "$d" 2>/dev/null | wc -l)"; else printf '%s absent\n' "$d"; fi; done; done

echo '== 5. volume mail_sent =='
dc exec -T mailbox sh -c 'ls -la /state'

echo '== 5. listes du pont (compteurs seulement) =='
dc exec -T app node --input-type=module <<'JS'
import http from "node:http";
for (const account of ["info", "contact"]) {
  for (const folder of ["inbox", "sent"]) {
    const payload = JSON.stringify({account, folder, action:"list"});
    const req = http.request({socketPath: process.env.SEMEL_MAIL_BRIDGE, method:"POST",
      headers:{"Content-Length":Buffer.byteLength(payload)}}, res => {
      let body = "";
      res.on("data", chunk => body += chunk);
      res.on("end", () => {
        if (res.statusCode !== 200) process.exitCode = 1;
        console.log(account, folder, res.statusCode, res.statusCode === 200 ? JSON.parse(body).data.length : "-");
      });
    });
    req.end(payload);
  }
}
JS
```

Ce que le bloc ne fait pas : il n'affiche aucun contenu de message, aucune
adresse client, aucune ligne de journal (relevé 3) et n'écrit rien. Il ne
télécharge ni pièce jointe ni message. Le relevé 5 se relit à l'identique après
`dc restart mailbox` (relevé 7).

Note : un dossier `.Sent` Maildir contient des sous-dossiers `new` et `cur`
(parfois `tmp`) ; `ls` sur `.Sent` seul affiche `absent` sur un simple fichier
et `0 fichiers` sur un dossier dont les messages sont dans `cur`. C'est
pourquoi le bloc compte aussi `.Sent/new` et `.Sent/cur`. Aucun nom de message
n'est affiché, seulement un nombre de fichiers.

### Relevés VDS à refaire sur place (à exécuter par l'exploitant)

Liste exacte de ce qu'il faut relever sur la VDS pour clore le diagnostic. Rien
ci-dessous n'a été exécuté depuis ce poste : aucune commande n'est lancée sur la
production, aucun fichier n'y est modifié. Les chemins sont ceux de
`docker-compose.production.yml` (`mailbox` : `/mail` = `/var/vmail/semel`,
`/state` = volume `mail_sent`, `/relay` = `/run/semel-mail`, `/logs/current` =
`/var/log/mail.log`, `/logs/previous` = `${SEMEL_PREVIOUS_MAIL_LOG:-/var/log/mail.log.1}`)
et de `scripts/semel-mail.sh` (`/run/semel-mail/smtp.sock`, unité
`semel-mail.socket`).

**0. Préparation (sans effet sur la production)**

- Deux boîtes de test autorisées uniquement (jamais une adresse client réelle),
  notées ici `boite-test-1@…` et `boite-test-2@…`.
- Un créneau où personne d'autre n'administre la Messagerie (le relevé 2
  consomme des envois réels).
- La fonction `dc()` de `docs/messagerie-semel.md` :
  `dc() { docker compose --project-name semel --env-file /opt/semel/.env -f docker-compose.production.yml "$@"; }`

**1. État du service et du socket** (lecture seule)

- `dc ps mailbox` : le conteneur tourne.
- `systemctl is-active semel-mail.socket` : `active`.
- `curl -q --noproxy '*' --max-time 8 --unix-socket /run/semel-mail/smtp.sock --request NOOP smtp://localhost` :
  le relais répond (même contrôle que `scripts/semel-mail.sh check`).
- Relever la révision réellement déployée : le hash de l'image `mailbox`
  (`docker image inspect --format '{{.Id}}' $(dc images -q mailbox)`), et le
  comparer au hash de ce lot (`a5963f29`) ; si la VDS n'expose pas de révision
  applicative, noter simplement l'identifiant d'image obtenu.

**2. Envoi réel depuis chaque boîte (le seul point qui consomme des envois)**

- Administration → Messagerie, choisir `info`, envoyer à `boite-test-1@…` un
  message au sujet reconnaissable (`recette-83-info`).
- Refaire avec `contact`, sujet `recette-83-contact`, vers `boite-test-2@…`.
- Relever dans la boîte de test destinataire : l'en-tête `From` complet, le
  `Return-Path`, le `Message-ID`, la date, et l'absence de `Reply-To`.
- Relever dans les Envoyés de l'application : chaque boîte ne voit que sa ligne,
  avec son adresse.
- Relever le statut affiché (queued / sent / deferred / bounced / unknown).

**3. Enveloppe SMTP réelle** (lecture des journaux, aucun envoi)

- `dc exec -T mailbox sh -c "grep -E 'recette-83-(info|contact)|queued as' /logs/current /logs/previous 2>/dev/null | tail -40"`
  ou, si les journaux sont hors conteneur, `grep` équivalent sur
  `/var/log/mail.log` et `/var/log/mail.log.1`.
- Pour chaque sujet, relever la ligne `postfix/cleanup` (`message-id=`), la
  ligne `from=<…>` et la ligne `to=<…> status=…`.
- Vérifier que `from=` vaut l'adresse de la boîte choisie, jamais l'autre, et
  que le `message-id=` correspond à celui de l'en-tête reçu.
- Relever aussi `postconf -h sender_canonical_maps`, `sender_canonical_classes`,
  `masquerade_domains` et `smtp_generic_maps` : toute règle non vide peut
  réécrire l'expéditeur et doit être notée.

**4. Réponse et transfert réels (deux envois de plus)**

- Depuis la boîte de test, répondre à `recette-83-info` ; dans l'application,
  répondre depuis `contact` (l'autre boîte) avec le fil d'origine.
- Relever `From`, `In-Reply-To`, `References` et le destinataire effectif.
- Transférer ce message vers `boite-test-2@…` depuis `info`.
- Relever de nouveau l'enveloppe dans les journaux (relevé 3) : `from=` doit
  rester l'adresse de la boîte émettrice, le fil d'origine conservé.

**5. Dossier Envoyés réel (Maildir et volume)**

- `dc exec -T mailbox sh -c "ls -la /mail/info /mail/contact /mail/info/.Sent /mail/contact/.Sent 2>&1"`
  et l'équivalent sur `/var/vmail/semel/{info,contact}` côté hôte : relever
  l'existence, la date et le nombre de fichiers de chaque dossier `.Sent`.
- `dc exec -T mailbox sh -c "ls -la /state"` : présence de `sent.sqlite3`
  (volume `mail_sent`, monté en écriture ; `/mail` est monté en lecture seule).
- `dc exec -T app node --input-type=module` avec le script `list` de
  `docs/messagerie-semel.md`, sur `info` et `contact`, `inbox` et `sent` :
  relever le nombre de lignes par boîte et vérifier qu'aucune ligne de `info`
  n'apparaît dans `contact` (et inversement).
- Vérifier que les messages de test ne sont **pas** dans le `.Sent` de l'autre
  boîte ; s'ils y sont, noter le chemin exact : c'est le symptôme du mélange.

**6. Pièce jointe réelle**

- Envoyer depuis `info` un message avec une pièce PDF de test (document
  fictif, sans donnée client) vers `boite-test-1@…`.
- Relever dans l'application la ligne Envoyés correspondante, le nom, la taille
  et l'empreinte SHA-256 affichés ; télécharger la pièce et comparer
  l'empreinte au fichier d'origine.
- Vérifier qu'elle n'apparaît ni dans les Envoyés ni dans le `.Sent` de
  `contact`.

**7. Reconnexion**

- `dc restart mailbox` (ou `dc up -d --no-deps --force-recreate mailbox`),
  attendre `dc ps mailbox` à `running`, puis refaire le relevé 5.
- Relever les lignes Envoyés, les pièces jointes et les statuts avant/après :
  ils doivent être identiques, et toujours cloisonnés par boîte.

**8. Ce qui clôt le diagnostic**

- Relevés 2, 3, 4, 5, 6 identiques entre `info` et `contact` : le mélange
  d'expéditeurs n'est pas reproduit en production.
- Un écart sur un seul relevé (par exemple `from=` de `contact` égal à
  `info@…`) : noter le relevé, la ligne de journal exacte et le `message-id`,
  sans copier de contenu de message ni d'adresse client réelle dans le dépôt.
- Aucun relevé ne doit être collé dans ce dépôt s'il contient une adresse
  réelle, un identifiant ou un contenu de message : ne consigner que les
  constats.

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
