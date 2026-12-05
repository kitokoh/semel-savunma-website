# MES Savunma — site & portail

Application full-stack : site vitrine trilingue (TR / FR / AR) avec **CMS intégré**
pour éditer tout le contenu sans toucher au code, formulaire de devis avec envoi
d'e-mail réel, espace client (commandes + suivi) et espace d'administration.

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

### 2. Trilingue TR / FR / AR
- Dictionnaire complet dans `client/src/i18n/dictionary.ts` (3 langues, ~450 clés).
- `I18nProvider` applique `lang` et `dir` sur `<html>` : l'arabe passe en **RTL**.
- Sélecteur de langue dans l'en-tête, préférence conservée en `localStorage`.
- Les noms de produits sont stockés en trois langues en base et résolus côté client.

### 2 bis. CMS — modifier le site sans toucher au code
Tout le contenu éditorial vit en base (`content_entries`) et s'édite depuis
`/admin/contenu`, comme dans WordPress :

| Écran | Route | Ce qu'on y fait |
|---|---|---|
| Contenu | `/admin/contenu` | Choisir une page et une section, éditer chaque texte dans les 3 langues, onglets par langue avec compteur de clés traduites |
| Pages | `/admin/pages` | Titre, adresse, ordre de navigation, publication et SEO par langue ; création de pages |
| Médiathèque | `/admin/medias` | Téléverser des images, renseigner le texte alternatif dans les 3 langues, copier l'URL |
| Réglages | `/admin/reglages` | Coordonnées, réseaux sociaux, raison sociale |
| Historique | `/admin/historique` | Journal de chaque modification (qui, quand, avant → après) avec restauration en un clic |

**Comment le contenu est résolu.** Le front lit la base d'abord ; si une clé n'y
existe pas (ou si l'API ne répond pas), il retombe sur le dictionnaire compilé.
Conséquence : une base vide n'affiche jamais un site blanc, et une clé ajoutée
au code apparaît immédiatement même avant d'être traduite.

**Images.** Les octets sont stockés en base (`media_blobs`) et servis par
`GET /media/:id` avec un ETag fort et un cache navigateur d'un an. Ce choix
évite un volume persistant : l'application tourne dans un conteneur dont le
disque est effacé à chaque déploiement, une image écrite sur disque
disparaîtrait. Limite : 8 Mo par image, formats JPEG/PNG/WebP/GIF/AVIF/SVG.

**Historique.** Chaque écriture passe par `server/cms.ts`, qui enregistre la
valeur précédente et la nouvelle dans `content_revisions` dans le même appel.
L'écran Historique permet de restaurer une version antérieure.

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
pnpm db:generate   # génère une migration depuis drizzle/schema.ts
pnpm db:migrate    # applique les migrations
```

Le catalogue de référence et **tout le contenu CMS initial** (5 pages,
10 réglages, 1 353 lignes de contenu dans les 3 langues) sont insérés par des
migrations de données (`0001_catalogue_reference.sql`, `0002_mes_catalogue.sql`, `0004_cms_seed.sql`),
donc présents aussi en production dès le premier déploiement.

## Ajouter ou modifier du contenu

**Depuis l'interface** — c'est le cas normal : `/admin/contenu`, on choisit la
page, la section et la langue, on édite, on enregistre. Aucun redéploiement.

**Depuis le code** — pour ajouter une nouvelle clé :

1. Ajouter la clé et sa traduction française dans `client/src/i18n/dictionary.ts`
   (les 5 autres langues sont typées : une clé manquante casse le typecheck).
2. `pnpm content:manifest` — la clé apparaît dans l'éditeur, rattachée à sa page.
3. `pnpm db:seed` (ou `node scripts/export-seed-sql.mjs` pour la production).

```bash
pnpm content:manifest   # régénère client/src/i18n/content-manifest.ts
pnpm db:seed            # insère les clés manquantes (n'écrase rien)
```
