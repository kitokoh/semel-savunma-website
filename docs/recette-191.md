# Recette 191 — Messagerie .com.tr, webmail et architecture d'envoi

Lot P1 « Mail webmail and sending architecture ». **Audit sans modification de
DNS, sans envoi réel, sans secret.** Ce document rassemble l'état vérifié dans
le dépôt et les relevés déjà consignés (PR #255, 29 décembre 2026) ; il ne
prétend pas remplacer un contrôle sur la VDS.

Révision testée : `4188d1af` (base de la branche `qa/191-mail-architecture`).

## 1. Inventaire (état du dépôt + relevés du 29 décembre)

| Élément | Valeur | Source |
|---|---|---|
| MX | `10 mail.semelsavunma.com.tr` | `docs/verification-messagerie-com-tr.md` §8 |
| SPF | `v=spf1 ip4:193.111.76.178 ~all` | même, §3 |
| DKIM | sélecteur `vds2026` (`vds2026._domainkey`) | même, §3 |
| DMARC | `v=DMARC1; p=none; adkim=r; aspf=r` | même, §3 |
| PTR | `mail.semelsavunma.com.tr` | même, §3 |
| Boîtes | `info@`, `contact@`, `no-reply@` (automatique) | `server/services/vds-mail.ts` |
| Envoi applicatif | `/run/semel-mail/smtp.sock` pour les courriels automatiques. `SEMEL_MAIL_BRIDGE=/bridge/mail.sock` pour la messagerie. | `docker-compose.production.yml`, `server/services/vds-mail.ts` |
| Webmail public | aucun : `webmail.` échoue en TLS, `mail.` répond 404 | `verification-messagerie-com-tr.md` §4 |
| Accès réel | interface intégrée `/fr/admin/mailbox` (SPA derrière session admin) | même §4 |
| Accès client | IMAPS `mail.semelsavunma.com.tr:993`. TLS vérifié sur 465 le 29/12. Délai dépassé sur 587 depuis le poste testé. | même §8 |

## 2. Qui envoie quoi (code du dépôt)

- `server/services/vds-mail.ts` : `From: Semel Savunma <no-reply@…>` ou
  `<contact@…>` selon `sales`, `Reply-To` commercial, `Message-ID`,
  `In-Reply-To`/`References` pour les fils. Envoi par le socket Unix.
- `server/mailbox.ts` : l'administration choisit `info`, `contact` ou
  `resend`. Pour `info`/`contact`, l'application transmet le compte au pont ;
  pour `resend`, l'envoi passe par `https://api.resend.com/emails` avec
  `Idempotency-Key`.
- Le pont des boîtes (`scripts/mail_bridge.py`) construit l’expéditeur et l’enveloppe SMTP à partir du compte sélectionné.
  Il tient un historique local des soumissions. L’application Gmail et son compte sortant se vérifient séparément.
  Voir `docs/recette-83.md` pour les contrôles sur données fictives.

## 3. Ce qui reste à vérifier sur la VDS (non fait ici)

1. **Réception et envoi réels** : un message vers une boîte externe de test et
   son retour, avec relevé des en-têtes `Authentication-Results` (SPF, DKIM,
   DMARC).
2. **Webmail** : décider entre déployer un client (Roundcube/SnappyMail) avec
   certificat valide ou retirer l'enregistrement `webmail.` — décision
   fondateur, hors périmètre.
3. **Récupération de compte** : procédure de réinitialisation des mots de passe
   des boîtes ; à documenter par le responsable des secrets, pas ici.
4. **Port 587** : revalider depuis un réseau non filtré ; le 465 TLS implicite
   est le réglage documenté.

## 4. Recommandation

Le montage actuel (Postfix local + socket privé + boîtes `info`/`contact`
séparées + interface admin) est cohérent et ne doit pas être remplacé par un
SMTP public. À conserver, avec deux points d'attention : durcir DMARC après
observation (`quarantine` puis `reject`) et trancher le sort de `webmail.`.

## 5. Blocages

- Aucun accès à la VDS dans cet environnement : pas de relevé DNS ni de test
  d'envoi exécuté ici. Les valeurs du tableau proviennent des relevés committés
  le 29 décembre 2026 (PR #255), pas d'une mesure nouvelle.
- Aucun secret, aucune adresse réelle dans ce document.
