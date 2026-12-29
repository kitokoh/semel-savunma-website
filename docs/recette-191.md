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
| Envoi applicatif | socket Unix `/run/semel-mail/smtp.sock` (`SEMEL_MAIL_BRIDGE`), Postfix local, pas de 587 public | `docs/messagerie-semel.md` |
| Webmail public | aucun : `webmail.` échoue en TLS, `mail.` répond 404 | `verification-messagerie-com-tr.md` §4 |
| Accès réel | interface intégrée `/fr/admin/mailbox` (SPA derrière session admin) | même §4 |
| Accès client | IMAPS `mail.semelsavunma.com.tr:993` ; soumission externe 587 désactivée ; 465 TLS valide au 29/12 | même §8 |

## 2. Qui envoie quoi (code du dépôt)

- `server/services/vds-mail.ts` : `From: Semel Savunma <no-reply@…>` ou
  `<contact@…>` selon `sales`, `Reply-To` commercial, `Message-ID`,
  `In-Reply-To`/`References` pour les fils. Envoi par le socket Unix.
- `server/mailbox.ts` : l'administration choisit `info`, `contact` ou
  `resend`. Pour `info`/`contact`, l'application transmet le compte au pont ;
  pour `resend`, l'envoi passe par `https://api.resend.com/emails` avec
  `Idempotency-Key`.
- Le pont VDS (hors dépôt) pose les en-têtes, l'enveloppe et le dossier
  Envoyés : c'est là que se situe le seul risque de mélange d'expéditeurs
  (diagnostic à faire, voir `docs/recette-83.md`).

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
