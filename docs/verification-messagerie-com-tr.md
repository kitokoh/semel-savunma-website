# Vérification de la messagerie du domaine `semelsavunma.com.tr`

Contrôle réalisé le 26 décembre 2026 depuis un poste externe (sandbox Linux), sans
authentification et sans envoi de message. Aucun secret n'est reproduit dans ce
document : ni jeton, ni mot de passe, ni clé privée.

## 1. Fournisseur réel

Le domaine `semelsavunma.com.tr` n'est **pas** hébergé chez Resend ni chez un
fournisseur SaaS de messagerie. La messagerie est auto-hébergée sur le VDS
`193.111.76.178` :

- **Réception** : Postfix + Dovecot (Maildir `/var/vmail/semel/{info,contact}`),
  décrits dans `docs/messagerie-semel.md` et `scripts/semel-inbound.sh`.
- **Envoi** : Postfix sortant avec OpenDKIM (`scripts/semel-mail.sh`), relayé par
  le socket privé `/run/semel-mail/smtp.sock` consommé par l'application
  (`server/services/vds-mail.ts`).
- **Resend** n'est qu'un compte optionnel distinct, sélectionnable dans
  l'interface (`account: "resend"` dans `server/mailbox.ts`). Il ne sert pas le
  domaine `.com.tr`.

## 2. Réception

| Élément | Valeur observée | Statut |
|---|---|---|
| MX `semelsavunma.com.tr` | `10 mail.semelsavunma.com.tr` | OK |
| A `mail.semelsavunma.com.tr` | `193.111.76.178` | OK |
| PTR `193.111.76.178` | `mail.semelsavunma.com.tr` | OK |
| Port 25 + STARTTLS | certificat Let's Encrypt valide (CN `mail.semelsavunma.com.tr`) | OK |
| IMAPS 993 | TLS 1.3, certificat valide, `NOOP` → `OK` | OK |
| Politique destinataires (port 25) | `contact@`, `info@`, `no-reply@` → 250 ; inconnu → 550 ; relais externe → 554 | OK |

Le contrôle SMTP/IMAPS complet (sans envoi) a été rejoué et ne remonte aucune
anomalie. Le workflow GitHub `mail-tls.yml` (dernier run n°6, 23 décembre 2026)
est également en succès.

## 3. Envoi

| Élément | Valeur observée | Statut |
|---|---|---|
| SPF | `v=spf1 ip4:193.111.76.178 ~all` | OK |
| DKIM | sélecteur `vds2026` publié (`vds2026._domainkey`) | OK |
| DMARC | `v=DMARC1; p=none; adkim=r; aspf=r` | OK (surveillance seule) |
| PTR / rDNS | `mail.semelsavunma.com.tr` | OK |

Remarque : `p=none` signifie qu'aucune action n'est imposée aux messages en échec
d'authentification. C'est un choix de surveillance ; un durcissement
(`quarantine` puis `reject`) pourra être envisagé après une période d'observation.

## 4. Accès webmail

- **Aucun client webmail public fonctionnel** n'est exposé :
  - `https://webmail.semelsavunma.com.tr/` : HTTP renvoie 308 vers HTTPS, mais la
    poignée de main TLS échoue (aucune réponse applicative).
  - `https://mail.semelsavunma.com.tr/` : répond volontairement `404`
    (`Caddyfile.production`).
- **L'accès réel** se fait par la messagerie intégrée à l'administration :
  - `https://semelsavunma.com/fr/admin/mailbox` → 200 (SPA derrière authentification)
  - `https://semelsavunma.com/tr/admin/mailbox` → 200
  - `https://semelsavunma.com.tr/...` → redirection 301 vers `.com`.
- **Accès client IMAP** : `mail.semelsavunma.com.tr:993` en SSL/TLS, avec
  l'adresse complète et le mot de passe propre à la boîte (voir
  `docs/acces-messagerie.md`). La soumission SMTP authentifiée pour clients
  externes n'est pas activée.

## 5. Points non confirmés

- **Ports 587 et 465** : les tests depuis le sandbox ont expiré (timeout). Cela
  peut provenir d'un filtrage sortant du sandbox et ne permet pas de conclure.
  À revalider depuis un réseau externe non filtré.
- **Authentification IMAP externe** avec les mots de passe définitifs : non
  testée ici (aucun identifiant fourni, et aucun secret ne doit transiter).

## 6. Recommandations

1. Décider du sort du sous-domaine `webmail.` : soit déployer un vrai client
   webmail (Roundcube/SnappyMail) avec certificat valide, soit retirer
   l'enregistrement DNS pour éviter une promesse d'accès non tenue.
2. Documenter clairement dans `docs/acces-messagerie.md` que le « webmail » est
   l'interface `/admin/mailbox` et non un sous-domaine public.
3. Rejouer le contrôle `mail-tls.yml` après toute modification DNS ou certificat.
4. Envisager le durcissement DMARC après observation.

## 7. Limites de cette intervention

La branche `feat/mail-operations-webmail` et la PR #191 mentionnées dans la
demande n'existaient pas sur le dépôt (seules `main` et
`feat/commercial-core-v2` étaient présentes). La branche a donc été créée depuis
`main` et ce document y est proposé.
