# MES Savunma — site & portail

Application full-stack : site vitrine trilingue (TR / FR / AR), formulaire de devis
avec envoi d'e-mail réel, espace client (commandes + suivi) et espace d'administration.

Refonte moderne du site [messavunma.com](https://www.messavunma.com/) — MES Arge Savunma
Yatırım Sanayi Ticaret Ltd. Şti., Konya (Turquie).

> **Contenu** : textes, coordonnées, NSN et certifications proviennent du site public
> messavunma.com. Aucune donnée n'est inventée ; les références du catalogue sont
> celles publiées par la société.

## Stack

- **Front** : React 19 + Vite + Tailwind v4 + wouter
- **API** : tRPC sur Hono (`/trpc`)
- **Base** : PostgreSQL via Drizzle ORM
- **Auth** : e-mail / mot de passe, cookie de session, rôles `user` / `admin`
- **E-mail** : Resend (API HTTP sortante)

## Fonctionnalités

### 1. Formulaire de devis → e-mail réel
`POST /trpc/quotes.submit` enregistre la demande **puis** envoie deux e-mails via
Resend : une notification au bureau commercial et un accusé de réception au
demandeur. Chaque envoi est journalisé (`quote_requests.email_sent`,
`email_error`). Si la clé est absente, la demande est **quand même enregistrée**
et l'interface le dit explicitement — elle n'affiche jamais « e-mail envoyé »
quand rien n'est parti.

### 2. Trilingue FR / TR / AR
- Dictionnaire complet dans `client/src/i18n/dictionary.ts` (3 langues, ~250 clés).
- `I18nProvider` applique `lang` et `dir` sur `<html>` : l'arabe passe en **RTL**.
- Sélecteur de langue dans l'en-tête, préférence conservée en `localStorage`.
- Les noms de produits sont stockés en trois langues en base (`name_fr`,
  `name_tr`, `name_ar`) et résolus côté client.

### 3. Site dynamique
| Espace | Routes | Accès |
|---|---|---|
| Public | `/`, `/kurumsal`, `/kabiliyetler`, `/urunler`, `/iletisim` | tous |
| Auth | `/giris`, `/kayit` (alias `/login`, `/signup`) | — |
| Client | `/hesabim`, `/hesabim/siparisler`, `/hesabim/siparisler/:id`, `/hesabim/yeni-siparis` | connecté |
| Admin | `/admin`, `/admin/talepler`, `/admin/siparisler`, `/admin/urunler` | rôle `admin` |

- **Client** : catalogue avec panier, passage de commande, historique, frise de
  suivi et chronologie détaillée.
- **Admin** : tableau de bord chiffré, traitement des demandes de devis,
  changement de statut des commandes (déclenche l'e-mail de notification au
  client), gestion du catalogue (création / modification / retrait).

## Configuration

Variables d'environnement (Web Admin → Secrets) :

| Clé | Rôle |
|---|---|
| `RESEND_API_KEY` | envoi réel des e-mails |
| `QUOTE_NOTIFY_EMAIL` | destinataire des demandes (défaut `info@messavunma.com`) |
| `QUOTE_FROM_EMAIL` | expéditeur vérifié chez Resend |

Sans `RESEND_API_KEY`, tout le reste fonctionne : les demandes et commandes sont
enregistrées et visibles dans l'admin, seul l'envoi d'e-mail est désactivé.

## Devenir administrateur

L'inscription crée un compte `user`. Pour obtenir l'accès admin, passer le rôle
à `admin` sur la ligne correspondante de la table `users` (panneau base de
données de la plateforme) :

```sql
UPDATE users SET role = 'admin' WHERE email = 'vous@exemple.com';
```

## Développement

```bash
pnpm install
pnpm dev        # API :3001 + Vite :3000
pnpm typecheck
pnpm test
```

## Migrations

```bash
pnpm drizzle-kit generate
```

Le catalogue de référence (12 références trilingues) est inséré par une
migration de données, donc présent aussi en production.
