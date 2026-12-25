# Semel Savunma — site & portail

Application full-stack : site vitrine **multilingue (TR / FR / EN / AR / RU / UK)** avec
**CMS intégré** pour éditer tout le contenu sans toucher au code, formulaire de
devis avec envoi d'e-mail réel, espace client (commandes + suivi) et espace
d'administration.

Adresse web canonique prévue : [semelsavunma.com](https://semelsavunma.com/). Le domaine `.com.tr` reste réservé au courrier et redirige les pages publiques vers `.com` ; les routes API restent compatibles pour les anciennes applications mobiles. Semel Savunma Teknoloji Sanayi ve Ticaret Limited Şirketi, Konya (Turquie).

> **Contenu** : textes, coordonnées, NSN et certifications proviennent du site public
> messavunma.com. Aucune donnée n'est inventée ; les références du catalogue sont
> celles publiées par la société.

## Stack

- **Front** : React 19 + Vite + Tailwind v4 + wouter
- **API** : tRPC sur Hono (`/trpc`)
- **Base** : PostgreSQL 17 via Drizzle ORM ; la console PostgreSQL de la VDS a affiché le client `psql 17.12` le 16 décembre 2026. La version exacte du serveur reste à confirmer avec `SELECT version()`.
- **Auth** : e-mail / mot de passe, cookie de session, rôles `user` / `admin`
- **E-mail** : [Postfix sur VDS](docs/communication-vds.md) et Resend pour les brouillons marketing

---

## Architecture technique et déploiement

| Couche | Technologie | Responsabilité |
|---|---|---|
| Interface | React 19, Vite, Tailwind CSS 4, wouter | Site multilingue, espace client et administration |
| Accès API | tRPC, TanStack Query, Zod | Contrats typés, validation et appels client |
| Serveur | Node.js, Hono | API, sessions, médias et rendu HTML SEO |
| Données | PostgreSQL, Drizzle ORM | Comptes, catalogue, CMS et commandes |
| E-mail | VDS · Postfix | Notifications de devis et de commandes |
| Production | Docker Compose sur VDS Verinox, Caddy | Application Node/Hono, PostgreSQL persistant et migrations Drizzle |

```mermaid
flowchart LR
  Visitor["Visiteur / client / admin"] --> Browser["Navigateur<br/>React 19 · wouter"]
  Browser -->|"HTTPS · /trpc"| Hono["Node.js · Hono<br/>tRPC · Zod · Auth"]
  Hono --> Drizzle["Drizzle ORM"]
  Drizzle --> PostgreSQL[("PostgreSQL")]
  Hono -->|"pré-rendu SEO"| Browser
  Hono --> Postfix["Postfix · VDS"]
  Hono -. "brouillons marketing" .-> Resend["Resend"]
  Docker["Production : VDS Verinox<br/>Caddy · Docker Compose"] --> Hono
```

En développement, Vite et l’API Hono sont deux processus ; Vite relaie les
requêtes API. En production, le Dockerfile construit les assets Vite et le
bundle serveur, puis un seul processus Hono sert l’API et le site compilé.
PostgreSQL reste un service séparé et persistant.

| Mode | Adresse ou cible | Particularités |
|---|---|---|
| Local | `http://localhost:<PORT>/tr` | La base peut être omise pour afficher le site public. |
| Réseau local | `http://<IP-DU-PC>:<PORT>/tr` | Même réseau privé ; ouvrir seulement le port Vite, pas celui de l’API. |
| Distant | VDS Verinox — `193.111.76.178` | Site canonique : `semelsavunma.com`. `.com.tr` conserve le service mail et ses enregistrements ; les pages web redirigent vers `.com`. Docker Compose, Caddy et PostgreSQL persistant ; déploiement de production contrôlé par release GitHub. |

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

Les constats métier et le suivi de finalisation sont dans
[`AUDIT_GLOBAL_SEMEL_SAVUNMA.md`](./AUDIT_GLOBAL_SEMEL_SAVUNMA.md),
[`ARCHITECTURE_FONCTIONNELLE.md`](./ARCHITECTURE_FONCTIONNELLE.md),
[`ADMIN_UX_REDESIGN.md`](./ADMIN_UX_REDESIGN.md),
[`MODULE_PROSPECTION.md`](./MODULE_PROSPECTION.md),
[`WORKFLOW_COMMANDES_EXPORT.md`](./WORKFLOW_COMMANDES_EXPORT.md),
[`PLAN_EXECUTION.md`](./PLAN_EXECUTION.md),
[`RAPPORT_TESTS.md`](./RAPPORT_TESTS.md) et
[`CHANGELOG_IMPLEMENTATION.md`](./CHANGELOG_IMPLEMENTATION.md).

### Déploiement de production sur le VDS Verinox

La production fonctionne sur le VDS Verinox (`193.111.76.178`) avec Docker
Compose, Caddy et PostgreSQL persistant. La console utilisée lors du contrôle
du 16 décembre 2026 a affiché `psql (17.12)`. Il s’agit de la version du client
`psql` ; vérifiez la version exacte du serveur avec `SELECT version()` avant de
la consigner comme version serveur.

Les fusions sur `main` testent le code et produisent un aperçu dans le résumé de la CI.
Avant toute création de version, présenter les changements, le commit et les essais à effectuer,
puis attendre l’accord explicite du propriétaire. La publication d’une version seule laisse
le site inchangé. Sur ordre distinct de déployer, lancer la CI manuellement sur le tag publié,
cocher `deploy_production` et saisir le même tag dans `confirm_tag`. Le workflow sauvegarde PostgreSQL,
applique les migrations et n’active le nouveau code qu’après les contrôles de
santé : vérifier `/api/health` et obtenir `db.status: ok` avant de considérer le
déploiement terminé. Le workflow persiste aussi la version et le commit du release
dans la configuration VDS, afin que `/api/health` continue de refléter la version
active après un redémarrage ou une recréation du conteneur. Guide opérationnel détaillé :
[`docs/architecture/deployment.md`](./docs/architecture/deployment.md).

#### Publier les APK sans déployer le site

Depuis **Actions → CI → Run workflow**, choisir le tag de release déjà publié,
laisser `deploy_production` décoché et cocher `publish_mobile_assets`. Le job
reconstruit puis signe Stock et Client avec les certificats épinglés, attend
l’approbation de l’environnement de signature, et ajoute la paire ainsi qu’un
manifeste SHA-256 aux assets de la release. Le déploiement du VDS reste séparé.
Si la détection indique qu’aucun changement mobile ne nécessite de build, cocher
`force_android` seulement si une nouvelle paire est explicitement souhaitée.

Quand le dépôt est public, les assets de release sont accessibles sans compte.
Après le passage du dépôt en privé, les liens GitHub exigent une authentification
GitHub et ne conviennent plus au téléchargement anonyme depuis le portail client.
Il faudra alors conserver ou déplacer la distribution client vers un stockage
public approuvé avant de rendre le dépôt privé. Le téléchargement direct actuel
reste servi par les pointeurs `latest.apk` du VDS. La réduction vérifiée de son
historique à deux paires et Firebase App Distribution restent à réaliser dans
le chantier #163.

Les **visuels produit** sont uniformisés par
`scripts/python/visuels_produit.py` (carré 760 px, fond commun, filigrane
Semel ; originaux dans `archive/visuels-origine-2026-12/`) et s'ouvrent en zoom
professionnel sur la fiche produit. Ils ont leur propre suivi (issue #20) :
[`docs/visuels-produit.md`](./docs/visuels-produit.md) pour l'état du catalogue et
[`docs/visuels-produit.csv`](./docs/visuels-produit.csv) pour la liste référence par
référence (3 533 lignes, état de chaque image).

Ouvrez [Messagerie](https://semelsavunma.com/fr/admin/mailbox) pour accéder aux boîtes info et contact. Le guide de connexion IMAP figure dans
[`docs/acces-messagerie.md`](./docs/acces-messagerie.md).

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
- **`sitemap.xml`** multilingue, en **index + fichiers** : `/sitemap.xml` est un
  `<sitemapindex>` de 30 fichiers — un par langue et par nature de page
  (`pages-<lang>`, `kurumsal-<lang>`, `yasal-<lang>`, `blog-<lang>`,
  `urunler-<lang>-<n>` sous `/sitemap-xml/`) — soit 21 576 URL aujourd'hui, dont
  les 3 564 fiches × 6 langues ; chaque fichier ne liste que sa langue, avec ses
  alternates hreflang, et le catalogue se découpe automatiquement par tranches de
  7 000 fiches (limite de 50 000 URL par fichier). Recalcul au plus une fois par
  10 min ; détail dans `docs/sitemap-multilingue.md` ;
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
- **Fiches produit** : rendu serveur avec titre, description factuelle,
  canonique, `hreflang`, image de partage, fil d’Ariane et données structurées
  `Product`. Les prix et stocks non publiés ne sont pas inventés. Les champs
  catalogue nécessaires sont décrits dans
  [`docs/seo-fiches-produits.md`](./docs/seo-fiches-produits.md).
- **Vérifier après chaque mise en ligne** : `/robots.txt`, `/sitemap.xml` et
  `/llms.txt` doivent répondre **200** sur `.com`, les canoniques du sitemap
  doivent toutes utiliser `.com`, et les pages publiques du `.com.tr` doivent
  rediriger vers `.com`. `node scripts/check-public-domains.mjs <commit>` vérifie
  aussi la compatibilité des anciennes routes API sur `.com.tr`.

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
`POST /trpc/quotes.submit` enregistre la demande puis tente une alerte interne via le VDS. Le client reçoit la réponse commerciale après intervention du bureau. La remise au relais est journalisée séparément de la demande. Voir [la procédure VDS](docs/communication-vds.md).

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
| `RESEND_API_KEY` | brouillons marketing uniquement |
| `QUOTE_NOTIFY_EMAIL` | destinataire des demandes (défaut `info@semelsavunma.com`) |
| `VDS_MAIL_ENABLED` | activer après recette du relais local |
| `SITE_URL` | URL publique canonique (défaut `https://semelsavunma.com`) |

Sans relais local, les demandes restent enregistrées. Aucun transfert automatique vers Resend.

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

Un guide interactif pour démarrer en local et partager le site sur le réseau
privé est disponible dans le fichier racine [deployer.html](./deployer.html).
Le déploiement de production suit le workflow GitHub Actions décrit dans le
guide d’architecture. La page fournit des commandes copiables, mais ne les
exécute jamais depuis le navigateur.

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

Utiliser **`pnpm run db:migrate`** pour les mises à niveau. La même commande
est utilisée par le service de migration sur le VDS. La correction des
virgules ne concerne que les références créées pendant l’import en cours.
Une référence existante garde ses libellés et sa description, même si un
opérateur les a modifiés entre deux mises à niveau. Un échec annule le lot.
La [procédure de livraison](docs/architecture/deployment.md) décrit le contrôle
du journal et les essais sur une base jetable.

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

### Dépôt local de référence

Sur le poste Windows de développement, ouvrez toujours le dépôt
`%USERPROFILE%\semel-savunma-website` dans votre terminal ou dans Codex.
`origin/main` est la référence partagée. Pour une nouvelle tâche, partez
de la branche principale à jour et travaillez sur une branche dédiée du
même dépôt. Évitez de créer un second clone pour chaque tâche.

Si plusieurs travaux doivent avancer en parallèle, utilisez les worktrees
du même dépôt plutôt que des clones indépendants. Avant de fermer une copie
existante, vérifiez ses commits, ses modifications locales et ses remises
Git. Intégrez seulement les changements utiles absents de `main` ; ne
recopiez pas les fichiers `.env`, les sauvegardes, les dépendances ni les
binaires générés. Gardez les anciennes copies intactes tant que la reprise
et le push ne sont pas vérifiés.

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
