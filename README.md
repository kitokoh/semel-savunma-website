# Semel Savunma — site & portail

Application full-stack : site vitrine **multilingue (TR / FR / EN / AR / RU)** avec
**CMS intégré** pour éditer tout le contenu sans toucher au code, formulaire de
devis avec envoi d'e-mail réel, espace client (commandes + suivi) et espace
d'administration.

Refonte moderne du site [semelsavunma.com](https://www.semelsavunma.com/) — MES Arge Savunma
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

---

## Architecture technique et déploiement

| Couche | Technologie | Responsabilité |
|---|---|---|
| Interface | React 19, Vite, Tailwind CSS 4, wouter | Site multilingue, espace client et administration |
| Accès API | tRPC, TanStack Query, Zod | Contrats typés, validation et appels client |
| Serveur | Node.js, Hono | API, sessions, médias et rendu HTML SEO |
| Données | PostgreSQL, Drizzle ORM | Comptes, catalogue, CMS et commandes |
| E-mail | Resend (facultatif) | Notifications de devis et de commandes |
| Production | Docker, Google Cloud Run (cible documentée) | Conteneur Node unique, avec base PostgreSQL persistante |

```mermaid
flowchart LR
  Visitor["Visiteur / client / admin"] --> Browser["Navigateur<br/>React 19 · wouter"]
  Browser -->|"HTTPS · /trpc"| Hono["Node.js · Hono<br/>tRPC · Zod · Auth"]
  Hono --> Drizzle["Drizzle ORM"]
  Drizzle --> PostgreSQL[("PostgreSQL")]
  Hono -->|"pré-rendu SEO"| Browser
  Hono -. "optionnel · API HTTP" .-> Resend["Resend"]
  Docker["Production : Docker / Cloud Run<br/>Hono sert le build Vite"] --> Hono
```

En développement, Vite et l’API Hono sont deux processus ; Vite relaie les
requêtes API. En production, le Dockerfile construit les assets Vite et le
bundle serveur, puis un seul processus Hono sert l’API et le site compilé.
PostgreSQL reste un service séparé et persistant.

| Mode | Adresse ou cible | Particularités |
|---|---|---|
| Local | `http://localhost:<PORT>/tr` | La base peut être omise pour afficher le site public. |
| Réseau local | `http://<IP-DU-PC>:<PORT>/tr` | Même réseau privé ; ouvrir seulement le port Vite, pas celui de l’API. |
| Distant | Google Cloud Run | Docker, secrets fournis par l’hébergeur et PostgreSQL managé ; appliquer les migrations avant la mise en service. |

La **bascule du domaine** vers l'application est décrite pas à pas dans
[`docs/bascule-domaine.md`](./docs/bascule-domaine.md) : préparation sans
toucher au DNS, contrôles avant et après, retour arrière.

Le guide de lancement à la racine du dépôt est
[deployer.html](./deployer.html). Ouvrez-le directement dans un navigateur.
Il affiche les commandes à copier ; il ne lance aucune commande et ne stocke
aucun secret.

Les détails et diagrammes sont dans
[docs/architecture/README.md](./docs/architecture/README.md) :
[système](./docs/architecture/system.md),
[déploiement](./docs/architecture/deployment.md),
[données](./docs/architecture/data-model.md) et
[sécurité / rôles](./docs/architecture/security.md).

### Déployer en production (Google Cloud Run + Neon)

Le dépôt contient un `Dockerfile` prêt pour Cloud Run. Prévoyez un projet
Google Cloud avec facturation activée, `gcloud` installé, une base PostgreSQL
Neon persistante et une URL HTTPS canonique. Le service Cloud Run est public ;
les opérations admin restent protégées par les rôles de l'application.

1. Dans Neon, créez une base de production et gardez son URL PostgreSQL directe
   (non poolée) pour les migrations. Dans Google Cloud Secret Manager, créez les
   secrets `DATABASE_URL` et `JWT_SECRET` ; accordez au compte de service Cloud
   Run l'accès à ces secrets. Ajoutez `RESEND_API_KEY` uniquement si l'envoi
   d'e-mails est activé. N'utilisez pas la base locale ni les comptes de test.
2. Depuis PowerShell, à la racine du dépôt, installez les dépendances et appliquez
   les migrations à la base de production après avoir vérifié son URL et sa
   sauvegarde :

   ```powershell
   pnpm.cmd install --frozen-lockfile
   $env:DATABASE_URL = Read-Host "URL PostgreSQL directe de production"
   pnpm.cmd run db:migrate
   Remove-Item Env:DATABASE_URL
   ```

3. Configurez le projet, créez le dépôt Artifact Registry une seule fois,
   construisez l'image avec Cloud Build et déployez-la. Remplacez la valeur de
   `SITE_URL` par le domaine HTTPS canonique de production :

   ```powershell
   $PROJECT_ID = Read-Host "ID du projet Google Cloud"
   $REGION = "europe-west1"
   $SITE_URL = "https://semelsavunma.com.tr"

   gcloud auth login
   gcloud config set project $PROJECT_ID
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
   gcloud artifacts repositories create semel-savunma --repository-format=docker --location=$REGION
   gcloud builds submit --tag "${REGION}-docker.pkg.dev/${PROJECT_ID}/semel-savunma/app:latest"
   gcloud run deploy semel-savunma `
     --image "${REGION}-docker.pkg.dev/${PROJECT_ID}/semel-savunma/app:latest" `
     --region $REGION --allow-unauthenticated --port 3000 `
     --set-env-vars "NODE_ENV=production,DB_DRIVER=http,SITE_URL=$SITE_URL" `
     --set-secrets "DATABASE_URL=DATABASE_URL:latest,JWT_SECRET=JWT_SECRET:latest"
   ```

   `DB_DRIVER=http` convient à Neon. Pour un autre PostgreSQL, utilisez
   `DB_DRIVER=tcp` et vérifiez que Cloud Run peut joindre la base. Pour activer
   Resend, ajoutez `RESEND_API_KEY=RESEND_API_KEY:latest` à `--set-secrets`.
   Si le dépôt Artifact Registry existe déjà, omettez sa commande de création.
4. Vérifiez l'URL de service et l'état de la base avant de basculer le DNS :

   ```powershell
   $SERVICE_URL = gcloud run services describe semel-savunma --region $REGION --format="value(status.url)"
   Invoke-WebRequest "$SERVICE_URL/api/health"
   ```

   Le contrôle doit indiquer `db.status: ok`. Pour rattacher le domaine et
   basculer le DNS avec un plan de retour arrière, suivez
   [`docs/bascule-domaine.md`](./docs/bascule-domaine.md).

Les **visuels produit** sont uniformisés par
`scripts/python/visuels_produit.py` (carré 760 px, fond commun, filigrane
Semel ; originaux dans `archive/visuels-origine-2026-12/`) et s'ouvrent en zoom
professionnel sur la fiche produit. Ils ont leur propre suivi (issue #20) :
[`docs/visuels-produit.md`](./docs/visuels-produit.md) pour l'état du catalogue et
[`docs/visuels-produit.csv`](./docs/visuels-produit.csv) pour la liste référence par
référence (3 533 lignes, état de chaque image).

---

## Architecture

Le flux d'une requête, de la base au navigateur :

```
PostgreSQL  ──►  Drizzle ORM  ──►  tRPC / Hono  ──►  rendu SEO serveur  ──►  React SPA
   (données)      (schéma typé)     (API + auth)     (HTML par requête)     (hydratation)
```

Une page publique est servie **deux fois** : d'abord un HTML complet rendu par le
serveur (titre, description, canonical, hreflang, JSON-LD, corps pré-rendu), puis
React prend le relais au montage et remplace ce corps par l'application
interactive. Un crawler ou un moteur de réponse lit donc du contenu réel sans
exécuter de JavaScript, tandis qu'un visiteur obtient une SPA fluide.

### 1. Base de données

PostgreSQL, accédé via **Drizzle ORM** (`drizzle/schema.ts`). Le choix de
PostgreSQL tient à trois besoins concrets : des colonnes JSON/texte longues pour
le contenu éditorial, des contraintes d'unicité (`products.code`,
`site_pages.slug`, `content_entries (key, locale)`) qui rendent les seeds
idempotents, et un hébergement géré disponible sur la plateforme.

Tables principales :

| Table | Rôle |
|---|---|
| `site_pages` | Pages du site : slug, chemin, titres et SEO **par langue**, publication, ordre de navigation |
| `content_entries` | Contenu éditorial : une ligne par `(clé, langue)`, avec section, page et libellé |
| `content_revisions` | Historique : valeur avant/après de chaque écriture, pour restauration |
| `site_settings` | Réglages (coordonnées, réseaux sociaux, raison sociale) |
| `media` / `media_blobs` | Médiathèque : métadonnées + octets de l'image, texte alternatif par langue |
| `products` | Catalogue NSN : nom et spécification **par langue** |
| `quote_requests` | Demandes de devis, avec journal d'envoi d'e-mail |
| `orders` / `order_items` / `order_events` | Commandes client, lignes et chronologie de suivi |
| `users` | Comptes, rôle `user` / `admin` |
| `files` | Fichiers stockés (stockage applicatif) |

**Multilingue en base.** Chaque texte traduisible a une colonne par langue :
`_tr`, `_fr`, `_en`, `_ar`, `_ru` (et `_uk` conservée pour compatibilité). Ce
choix — plutôt qu'une table de traductions générique — garde les requêtes
simples et typées, au prix d'une migration à chaque nouvelle langue. Les
colonnes ajoutées après coup (`name_en`, `name_ru`, `spec_en`, `spec_ru`) sont
**nullables** : une valeur absente retombe sur l'anglais puis le turc côté
client, donc aucune donnée existante n'est perdue.

**Migrations.** Le schéma est versionné dans `drizzle/migrations/`. Les données
initiales sont elles aussi des migrations, jouées au déploiement, pour que la
production démarre avec le site complet sans commande manuelle :

- `0001` / `0002` — catalogue de référence (12 NSN réels) ;
- `0004_cms_seed.sql` — 5 pages, 10 réglages et **2 275 lignes de contenu** dans
  les 5 langues, générées par `scripts/export-seed-sql.mjs` ;
- `0005_i18n_en_ru.sql` — colonnes EN/RU du catalogue ;
- `0006_products_en_ru.sql` — traductions EN/RU des 12 produits.

Tous les `INSERT` sont `ON CONFLICT DO NOTHING` et les `UPDATE` de traduction ne
touchent que les lignes encore vides : rejouer une migration ne réécrit jamais
un texte corrigé depuis l'admin.

### 2. Couche serveur / API

Un seul processus Node (Hono) sert l'API, le stockage et, en production, la SPA.

- **tRPC** (`server/routers.ts`) expose des procédures typées sous `/trpc` :
  `auth`, `cms`, `products`, `quotes`, `orders`, `admin`. Chaque procédure
  valide son entrée avec **zod** puis délègue à `server/db.ts` ou
  `server/services/*` — la logique métier ne vit pas dans le routeur.
- **Niveaux d'accès** : `publicProcedure`, `protectedProcedure` (connecté) et
  `adminProcedure` (rôle `admin`), définis une fois dans `server/_core/trpc.ts`.
- **Auth** : e-mail / mot de passe, cookie de session signé, rôles. Jamais
  réimplémentée dans les routeurs.
- **CMS** (`server/cms-router.ts`) : lecture publique (`publicContent`,
  `publicPages`, `publicSettings`, `publicMedia`) et écriture réservée à
  l'admin (`saveContent`, `createPage`, `saveSettings`, `restoreRevision`…).
- **Env** : accès centralisé et validé dans `server/_core/env.ts` ; une variable
  manquante échoue au démarrage plutôt qu'à la première requête.
- **Robustesse** : timeouts du pool PostgreSQL et garde-fous
  `unhandledRejection` / `uncaughtException` — une base injoignable ne bloque
  plus la requête indéfiniment, le HTML répond quand même.

### 3. Rendu et SEO

`server/seo.ts` produit, **par requête et par langue**, le HTML des pages
publiques. C'est le cœur du référencement et de la lisibilité par les IA.

- **Pré-rendu** : `renderPageAsync` injecte dans `index.html` le titre, la
  description, le canonical, les balises `hreflang`, Open Graph, Twitter Card,
  le JSON-LD et un **corps pré-rendu** (h1, texte, liens de navigation). Un
  crawler sans JS reçoit du contenu réel, pas un `<div id="root">` vide. Ce corps
  lit `content_entries` (page puis clés `global`, 60 s de cache) et retombe sur le
  dictionnaire compilé : un texte corrigé dans `/admin/contenu` apparaît donc
  aussi dans le HTML lu par les robots.
- **Fiches produit** : `/xx/urun/<code>` reçoit son propre `<title>`, sa
  description, son canonical (toujours l'URL du code stock, même si la page a été
  atteinte par un NSN ou une ancienne adresse), ses alternates hreflang et un
  JSON-LD `Product` (nom, SKU, P/N, NSN, plateforme) tirés de la ligne de
  catalogue, avec un cache de 60 s.
- **Pages institutionnelles et légales** : `/xx/kurumsal/<slug>` et
  `/xx/yasal/<slug>` reçoivent leur titre, leur description, leur canonical,
  leur JSON-LD `WebPage` et un corps pré-rendu (sections, articles, listes) tirés
  de `institutional.ts` et des documents légaux. Ce contenu existe en TR, FR, AR
  et EN : l'anglais est dans `institutional.en.ts` (issue #12) et dans les
  fichiers `legal-<page>.en.ts` (issue #10). Le russe, non traduit, sert la
  version de repli (TR pour l'institutionnel, FR pour le légal), la canonise et
  ne déclare que les quatre `hreflang` réellement servis.
- **hreflang** : chaque page déclare ses 5 variantes plus `x-default` (turc) ;
  les pages institutionnelles et légales en déclarent 4, `x-default` pointant sur
  la langue de repli réellement servie (TR pour l'institutionnel, FR pour le légal).
- **Canonical** : une URL par langue (`/tr`, `/fr`, `/en`, `/ar`, `/ru`).
- **JSON-LD** : `Organization` (NCAGE TL832, adresse Konya, zone servie,
  profils de langue), `BreadcrumbList`, `LocalBusiness` sur la page contact,
  `CollectionPage` sur le catalogue, `FAQPage` sur l'accueil (trois questions
  dont les réponses sont des clés de traduction, jamais un texte parallèle) et
  `Product` sur chaque fiche — avec `offers` sans prix : la demande de devis est
  déclarée, aucun tarif n'est inventé.
- **Aperçus de partage** : `og:image` large (1200 × 630) plus le logo carré,
  et `og:image:alt` sur les fiches produit.
- **`sitemap.xml`** multilingue : pages fixes avec alternates hreflang, pages
  institutionnelles et légales (TR/FR/AR/EN), et **tout le catalogue** (une URL par
  référence et par langue, ~17 000 entrées, recalculées au plus une fois par
  10 min) ;
  **`robots.txt`** autorisant explicitement GPTBot, OAI-SearchBot, ChatGPT-User,
  PerplexityBot et Perplexity-User, ClaudeBot et Claude-SearchBot,
  Google-Extended, Applebot-Extended, CCBot, MistralAI-User, DuckAssistBot,
  Bingbot — et interdisant `/admin`, `/hesabim`, `/trpc/`, `/api/` ; **`llms.txt`**
  décrivant l'entreprise, ses pages, ses adresses utiles, la règle « aucun prix
  publié, chaque commande est chiffrée » et la date de mise à jour.
- **Redirections et statuts** : `/` → **301** vers `/tr` (évite deux URL pour la
  même page) ; URL inconnue → **404 réel** ; `/admin` → `noindex, nofollow`.
- **SEO éditable** : titres et descriptions peuvent être surchargés depuis
  l'admin (lus en base, cache 60 s non bloquant).
- **Vérifier après chaque mise en ligne** : `/robots.txt`, `/sitemap.xml` et
  `/llms.txt` doivent répondre **200**. Au 9 décembre 2026, le domaine
  `www.semelsavunma.com` sert encore le site précédent (PHP derrière nginx,
  `Set-Cookie: PHPSESSID`, `Server: nginx`) : ces trois adresses y répondent
  **404**, et `/api/health` aussi. La même version lancée localement en
  production (`NODE_ENV=production node dist/index.js`) les sert toutes en 200,
  avec 17 866 URL au sitemap. Tant que le domaine pointe ailleurs, le balisage
  décrit ici n'est vu par aucun moteur : la mise en service reste à faire.

**Performance.** Compression gzip/brotli de toutes les réponses texte (page
d'accueil ≈ 6,9 Ko → 2,35 Ko), `Cache-Control: immutable` sur les assets hashés
et `no-cache` sur le HTML, preconnect polices, preload de l'image LCP,
`loading="lazy"` et dimensions sur les images.

### 4. Front

React 19 + Vite + Tailwind v4, routage par **wouter**.

- Les pages publiques (accueil, entreprise, capacités, produits, contact) sont
  dans le bundle initial ; **admin et portail client sont chargés à la demande**
  (`React.lazy`), soit ~40 % de bundle en moins au premier chargement.
- `PublicLayout` partage l'en-tête et le pied de page ; `AdminOnly` protège les
  routes d'administration (connecté **et** rôle `admin`).
- Le routeur utilise `base={/${locale}}` : les liens internes restent localisés.
- **Navigation dans les pages longues** : `/kurumsal` et `/kabiliyetler` portent
  un sommaire d'ancres (`PageNav` dans `ui-kit.tsx`), et chaque document de
  `/yasal/:slug` un sommaire de ses propres titres. Les ancres sont des liens
  `<a href="#…">` — utilisables sans JavaScript, copiables et indexables — et
  les sections portent `scroll-mt-24` pour ne pas finir sous l'en-tête collant.
  Les titres légaux sont identifiés par leur **rang** (`madde-N`), pas par leur
  texte, qui change selon la langue.
- **Accueil** : la grille des plateformes filtre les références mises en avant
  (`aria-pressed` sur chaque plateforme, remise à zéro possible) au lieu de
  renvoyer au catalogue entier ; la section porte l'ancre `#vitrine`. Un échec
  de chargement affiche un message et un bouton « réessayer », jamais une
  vitrine vide. Les vignettes passent par `ProductVisual`, qui sert un visuel de
  secours quand la photo manque — c'est le cas des 25 références dont l'image
  était le logo de l'entreprise (migration `0028`).
- **Visuels produit** : toutes les fiches passent par `ProductVisual`, qui les
  présente dans un cadre unique (fond de papier tramé, filet d'angle, marque
  Semel en filigrane à 10 %). Les photos viennent du site d'origine dans des
  formats très divers : elles sont contenues dans le cadre, jamais rognées, et
  leur propre fond n'est pas repeint. Les visuels qui montraient l'ancien logo
  sont retirés du catalogue par la migration
  `0029_retrait_visuels_ancienne_marque.sql` (277 fiches, fichiers conservés) —
  voir `docs/visuels-produit.md`.
- **Contact** (`client/src/pages/Contact.tsx`) : formulaire groupé en trois
  repères (coordonnées, besoin), compteur de caractères sur le message (limite
  serveur 4 000), bouton « Vider le formulaire », et une colonne de contact
  direct en tête — e-mail, téléphone, WhatsApp et itinéraire cliquables, plus
  une copie de l'adresse (`navigator.clipboard`, silencieuse si le contexte la
  refuse). Le bandeau qui dit que l'envoi automatique d'e-mail n'est pas
  configuré est conservé : il annonce l'état réel, il ne le masque pas.
- **Pied de page** (`client/src/components/SiteFooter.tsx`) : accroche de
  marque, identifiants défense en lignes alignées, quatre colonnes de liens
  (navigation, entreprise, mentions légales + achats, contact), puis un bandeau
  de bas de page avec les certifications publiées, l'origine (Konya) et un
  bouton « Haut de page ». Les intitulés de colonne sont des `h2`, l'adresse
  est un `<address>` : la structure reste lisible par un lecteur d'écran.

### 5. Multilingue

- **Dictionnaire** `client/src/i18n/dictionary.ts` : 5 langues, ~450 clés,
  typées — une clé manquante casse le typecheck.
- **`I18nProvider`** : la langue vient d'abord du **préfixe d'URL** (c'est elle
  qui porte le canonical et le hreflang), puis du choix mémorisé, puis du
  navigateur. Il applique `lang` et `dir` sur `<html>` : l'arabe passe en
  **RTL**. Un lien sans préfixe est réécrit vers la langue courante sans
  rechargement.
- **Surcharge en base** : le front lit `content_entries` d'abord ; si une clé
  n'y existe pas (ou si l'API ne répond pas), il retombe sur le dictionnaire
  compilé. Une base vide n'affiche jamais un site blanc.
- **`content-manifest.ts`** rattache chaque clé à sa page et sa section pour
  l'éditeur d'administration.

### 6. Admin

Surface d'administration sous `/admin`, réservée au rôle `admin` :

| Écran | Route | Ce qu'on y fait |
|---|---|---|
| Contenu | `/admin/contenu` | Choisir une page et une section, éditer chaque texte dans les 5 langues, onglets par langue avec compteur de clés traduites |
| Pages | `/admin/pages` | Titre, adresse, ordre de navigation, publication et SEO par langue ; création de pages |
| Médiathèque | `/admin/medias` | Téléverser des images, texte alternatif par langue, copier l'URL |
| Réglages | `/admin/reglages` | Coordonnées, réseaux sociaux, raison sociale |
| Historique | `/admin/historique` | Journal de chaque modification (qui, quand, avant → après) avec restauration en un clic |
| Produits | `/admin/urunler` | Créer / modifier / retirer une référence du catalogue, dans les 5 langues |
| Demandes / Commandes | `/admin/talepler`, `/admin/siparisler` | Traiter les devis, changer le statut des commandes (déclenche l'e-mail client) |

Chaque écriture passe par `server/cms.ts`, qui enregistre la valeur précédente
et la nouvelle dans `content_revisions` dans le même appel.

### 7. Comment tout s'articule

Le contenu vit en base, édité depuis l'admin. Le serveur lit cette base à chaque
requête de page publique et en tire un HTML complet et localisé — c'est ce qui
donne à la fois le SEO, le partage social et la citabilité par les IA. React
hydrate ensuite ce HTML en SPA, en relisant les mêmes données via tRPC pour les
parties dynamiques (catalogue, formulaires, espaces connectés). Le multilingue
traverse toutes les couches : colonnes `_xx` en base, préfixe d'URL côté serveur
et client, dictionnaire typé en repli. Une seule source de vérité (PostgreSQL),
un seul processus (Hono), et deux rendus du même contenu (serveur pour les
robots, client pour les humains).

---

## Fonctionnalités

### 1. Formulaire de devis → e-mail réel
`POST /trpc/quotes.submit` enregistre la demande **puis** envoie deux e-mails via
Resend : une notification au bureau commercial et un accusé de réception au
demandeur. Chaque envoi est journalisé (`quote_requests.email_sent`,
`email_error`). Si la clé est absente, la demande est **quand même enregistrée**
et l'interface le dit explicitement — elle n'affiche jamais « e-mail envoyé »
quand rien n'est parti.

### 2. Multilingue TR / FR / EN / AR / RU
- Dictionnaire complet dans `client/src/i18n/dictionary.ts` (5 langues, ~450 clés).
- `I18nProvider` applique `lang` et `dir` sur `<html>` : l'arabe passe en **RTL**.
- Sélecteur de langue dans l'en-tête, préférence conservée en `localStorage`.
- Les noms de produits sont stockés dans les 5 langues en base et résolus côté client.

### 2 bis. CMS — modifier le site sans toucher au code
Tout le contenu éditorial vit en base (`content_entries`) et s'édite depuis
`/admin/contenu`, comme dans WordPress (voir le tableau de la section Admin).

**Comment le contenu est résolu.** Le front lit la base d'abord ; si une clé n'y
existe pas (ou si l'API ne répond pas), il retombe sur le dictionnaire compilé.
Conséquence : une base vide n'affiche jamais un site blanc, et une clé ajoutée
au code apparaît immédiatement même avant d'être traduite.

**Images.** Les octets sont stockés en base (`media_blobs`) et servis par
`GET /media/:id` avec un ETag fort et un cache navigateur d'un an. Ce choix
évite un volume persistant : l'application tourne dans un conteneur dont le
disque est effacé à chaque déploiement, une image écrite sur disque
disparaîtrait. Limite : 8 Mo par image, formats JPEG/PNG/WebP/GIF/AVIF/SVG.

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
| `QUOTE_NOTIFY_EMAIL` | destinataire des demandes (défaut `info@semelsavunma.com`) |
| `QUOTE_FROM_EMAIL` | expéditeur vérifié chez Resend |
| `SITE_URL` | URL publique canonique (défaut `https://semelsavunma.com.tr`) |

Sans `RESEND_API_KEY`, tout le reste fonctionne : les demandes et commandes sont
enregistrées et visibles dans l'admin, seul l'envoi d'e-mail est désactivé.

`DATABASE_URL` et `JWT_SECRET` ne sont **obligatoires qu'en production**. Sur un
poste de développement, l'application démarre sans elles : le site public
s'affiche, le catalogue, le CMS, les comptes, les devis et les commandes
répondent par une erreur explicite au lieu de faire tomber le processus.

### Démarrer sans base

Prérequis : **Node.js 20.19 ou plus récent** (npm est inclus). Ce dépôt utilise
pnpm et `pnpm-lock.yaml` ; installez-le une fois depuis PowerShell ou un terminal :

```powershell
npm.cmd install --global pnpm@11.15.1
```

Dans PowerShell, utilisez `pnpm.cmd` si la stratégie d'exécution bloque
`pnpm.ps1` (par exemple `pnpm.cmd install`). Le guide de démarrage fournit les
commandes PowerShell adaptées.

```bash
cp .env.example .env   # puis laisser DATABASE_URL vide (ou supprimer .env)
pnpm install
pnpm run dev
```

Un guide interactif pour démarrer en local, partager sur le réseau privé ou
préparer un déploiement Cloud Run est disponible dans le fichier racine
[deployer.html](./deployer.html). Il fournit des commandes copiables, mais ne
les exécute jamais depuis le navigateur.

Le HTML des pages publiques est rendu normalement, mais `/urunler` n'a pas de
liens de catalogue et les fiches produit n'existent pas. `GET /api/health` dit
pourquoi :

```json
{ "ok": true, "db": { "status": "unconfigured" } }
```

`db.status` vaut `ok`, `unconfigured` (aucune `DATABASE_URL`), `unreachable`
(serveur arrêté, réseau, identifiants) ou `migrations_pending` (tables absentes
ou migrations du dépôt non appliquées, avec `applied` / `expected`). `ok` décrit
le processus, `db` décrit les données — les deux sont nécessaires, car un 503
pour une base absente ferait redémarrer un serveur dont les pages publiques
fonctionnent.

### Base PostgreSQL locale (Docker)

Un `docker-compose.yml` fournit un PostgreSQL 17 sur le port **5433** (pour ne
pas entrer en conflit avec un serveur déjà installé) :

```bash
docker compose up -d      # démarre messavunma-db
docker compose ps         # doit afficher (healthy)
pnpm run db:migrate       # schéma + catalogue + contenu CMS
pnpm run dev
```

Les migrations de données (`0001`, `0002`, `0004`–`0017`) insèrent le catalogue
réel et les 2 275 lignes de contenu : la base est utilisable immédiatement,
sans seed séparé.

`PORT` et `API_PORT` du fichier `.env` s'appliquent aux **deux** process (Vite
et l'API Hono) : le proxy du front suit le port de l'API. En développement,
`.env` l'emporte sur une variable déjà exportée dans le terminal
(`server/_core/load-env.ts`) — sans quoi une ancienne `DATABASE_URL` laissée
dans le shell ferait joindre une autre base, avec une erreur
d'authentification sans rapport avec le projet. Les données vivent dans le volume `messavunma-db-data` ;
seul `docker compose down -v` les efface.

Pour devenir administrateur, inscrire un compte via `/kayit` puis exécuter le
`UPDATE users SET role = 'admin'` de la section suivante :

```bash
docker exec messavunma-db psql -U messavunma -d messavunma \
  -c "UPDATE users SET role = 'admin' WHERE email = 'vous@exemple.com';"
```

## Comptes de test (reproductibles)

```bash
pnpm run db:seed-test
```

Le script `scripts/seed-test-accounts.mjs` crée ou met à jour, dans la base
courante :

| Rôle | E-mail par défaut |
| --- | --- |
| Admin | `admin@semelsavunma.com` |
| Client | `client@semelsavunma.com` (reçoit une commande de démonstration et un devis) |
| Client | `client2@semelsavunma.com` (compte vierge) |

Aucun mot de passe n'est versionné ni inclus dans la page HTML. Ces adresses
sont des identifiants de démonstration pour une base de développement, pas des
comptes de production. Soit vous fixez les mots de passe dans votre `.env`
local (non commité) :

```dotenv
TEST_ADMIN_PASSWORD=...
TEST_CLIENT_PASSWORD=...
```

soit le script génère un mot de passe aléatoire et l'affiche **une seule fois**
dans le terminal. Les e-mails sont personnalisables avec `TEST_ADMIN_EMAIL`,
`TEST_CLIENT_EMAIL` et `TEST_CLIENT2_EMAIL`. Le script est idempotent : relancé,
il ne duplique ni la commande ni le devis et laisse le mot de passe existant
inchangé s'il n'est pas fourni.

Ces comptes existent uniquement dans la base sur laquelle le script est lancé :
un environnement neuf les recrée avec la même commande.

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
10 réglages, 2 275 lignes de contenu dans les 5 langues) sont insérés par des
migrations de données (`0001_catalogue_reference.sql`, `0002_mes_catalogue.sql`,
`0004_cms_seed.sql`, `0005_i18n_en_ru.sql`, `0006_products_en_ru.sql`),
donc présents aussi en production dès le premier déploiement.

Les migrations suivantes corrigent les données déjà en base : `0018` renomme la
marque (« Semel Savunma »), `0019` remplace les anciennes coordonnées, `0021`
ajoute les détails de fiche et leurs photos, `0025` complète les données société
(TVA, NSPA) et `0026` remplace les 39 visuels produit dont le nom de fichier
portait l'ancienne marque (les fichiers d'origine sont conservés hors du build,
dans `archive/anciens-visuels/`).

## Parité avec le site d'origine

```bash
pnpm parity   # node scripts/parity-report.mjs
```

Vérifie que chaque donnée relevée sur messavunma.com est bien reprise — les
3 479 références et les 20 catégories du catalogue, les 5 pages
institutionnelles et les 4 pages légales (TR/FR/AR), les coordonnées et
identifiants société (MERSİS, sicil, vergi, NCAGE, NSPA), les 10 certificats et
les 10 logos — puis écrit `docs/parite-site-origine.md`. Les comptes sont lus
dans les migrations et le contenu TypeScript, jamais saisis à la main ; le
script sort en erreur si un point manque, il peut donc tourner en CI.

## Ajouter ou modifier du contenu

**Depuis l'interface** — c'est le cas normal : `/admin/contenu`, on choisit la
page, la section et la langue, on édite, on enregistre. Aucun redéploiement.

**Depuis le code** — pour ajouter une nouvelle clé :

1. Ajouter la clé et sa traduction dans `client/src/i18n/dictionary.ts`
   (les 5 langues sont typées : une clé manquante casse le typecheck).
2. `pnpm content:manifest` — la clé apparaît dans l'éditeur, rattachée à sa page.
3. `pnpm db:seed` (ou `node scripts/export-seed-sql.mjs` pour la production).

```bash
pnpm content:manifest   # régénère client/src/i18n/content-manifest.ts
pnpm db:seed            # insère les clés manquantes (n'écrase rien)
```
