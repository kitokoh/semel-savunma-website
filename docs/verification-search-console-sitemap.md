# Vérification Search Console — sitemap, fichier par fichier

Cette fiche se lit de haut en bas : ce qu'il faut faire **une seule fois** dans
Search Console, comment lire **chaque** fichier de sitemap, puis le tableau de
suivi à remplir après chaque mise en ligne.

Structure technique : `docs/sitemap-multilingue.md`. Contrôle automatique :
`scripts/check-sitemap.sh` (voir § 1).

---

## 0. État au 17 décembre 2026 — ce que sert réellement le domaine

`semelsavunma.com.tr` **sert bien le nouveau site** (contrairement à ce
qu'indiquait encore `README.md` : `www.semelsavunma.com` est l'ancien site).

```
GET https://semelsavunma.com.tr/api/health  → {"ok":true,"db":{"status":"ok","applied":56,"expected":56}}
GET https://semelsavunma.com.tr/sitemap.xml → 200, <urlset> unique, 21 492 URL, 2,8 Mo
GET https://semelsavunma.com.tr/robots.txt  → 200, Sitemap: …/sitemap.xml
```

Conséquence pour ce document : le découpage en 30 fichiers décrit dans
`docs/sitemap-multilingue.md` est **dans le dépôt, pas encore déployé**. Tant
qu'il ne l'est pas, Search Console ne voit qu'un fichier — et c'est cet état
qu'il faut d'abord constater dans les rapports (§ 2.2, colonne « aujourd'hui »).

## 1. Contrôle automatique, avant d'ouvrir Search Console

```sh
# production (3 564 fiches actives dans le catalogue)
./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564

# version locale : le serveur doit tourner, et SITE_URL dit où lire les fichiers
NODE_ENV=production PORT=4178 npx tsx server/_core/index.ts &
SITE_URL=http://127.0.0.1:4178 ./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564
```

Le script reconnaît les **deux formats** : s'il trouve encore l'ancien
`<urlset>` unique, il le signale (`KO`) puis teste un échantillon de pages
(accueil, institutionnel, légal, blog, fiche) au lieu des 30 fichiers.

Le script lit l'index, puis chaque fichier qu'il déclare, et affiche une ligne
`OK`/`KO` par fichier : statut HTTP, `application/xml`, nombre d'URL, langue
unique. Il échoue (code 1) si un contrôle ne passe pas — c'est le premier
garde-fou à faire passer après un déploiement.

**Si le script échoue, ne rien soumettre dans Search Console** : un fichier
déclaré et en 404 est un signal d'erreur durable.

---

## 2. Une seule soumission, puis la lecture des rapports

### 2.1 Soumettre l'index (une fois, puis seulement quand la structure change)

1. Search Console → propriété `semelsavunma.com.tr` (domaine, pas préfixe
   d'URL : le `www` et le domaine nu doivent être la même propriété).
2. **Sitemaps** → « Ajouter un sitemap » → `sitemap.xml` → Envoyer.
3. Ne **pas** soumettre les 30 fichiers : Google les découvre par l'index. Une
   soumission individuelle ne change rien et brouille le diagnostic.

L'état doit passer à **« Réussite »** en quelques heures (jusqu'à 48 h).
« Impossible de lire le sitemap » = voir § 5.

### 2.2 Lire la couverture, par type de page

C'est l'intérêt du découpage : **Pages** → cliquer sur « Sitemap » dans la
colonne *Source de la page*. Chaque fichier donne son propre compte d'URL
découvertes et indexées.

| Fichier | Ce qu'on y cherche | Attendu (après déploiement du découpage) |
| --- | --- | --- |
| `pages-<lang>.xml` (6) | 8 URL par langue : accueil, société, capacités, catalogue, contact, blog, 2 formulaires | 48 URL indexables |
| `kurumsal-<lang>.xml` (6) | 5 pages institutionnelles × 6 langues | 30 URL |
| `yasal-<lang>.xml` (6) | 4 pages légales × 6 langues | 24 URL |
| `blog-<lang>.xml` (6) | articles **réellement traduits** dans la langue | ~15 par langue, 90 au total |
| `urunler-<lang>-1.xml` (6) | fiches actives de la langue | 3 564 par langue, 21 384 au total |

Aujourd'hui (17/12/2026) la production sert encore **l'ancien fichier unique** :
Search Console montre donc 21 492 URL sous la source
`https://semelsavunma.com.tr/sitemap.xml` et aucun des 30 fichiers. Le tableau
ci-dessus est la référence **après déploiement** du découpage ; d'ici là, les
chiffres à lire sont ceux-ci (comptés sur le fichier servi, `<loc>` seulement —
jamais les `hreflang`, qui répètent les mêmes URL) :

| Source (aujourd'hui) | `<loc>` | Dont catalogue | Dont blog | Dont institutionnel | Dont légal |
| --- | --- | --- | --- | --- | --- |
| `sitemap.xml` (fichier unique) | 21 492 | 21 384 | 18 | 30 | 24 |

Écarts à noter par rapport au code :
- le blog ne sert que **3 articles** (18 URL = 3 × 6 langues). Ce n'est pas un
  cache ni un bug du sitemap : la base de production ne contient que ces trois
  articles, les douze autres n'ayant jamais reçu le seed
  le seed `scripts/seed-blog-depot.ts` (qui remplace les cinq anciens `seed-blog-*.ts`) (démonstration dans
  `docs/controle-sitemap-production-2026-12-17.md`, § 5) ;
- institutionnel et légal sont complets (5 et 4 pages × 6 langues).

---

## 3. Fichier par fichier : quoi vérifier et quoi faire

Le tableau est le même pour les six langues (`tr`, `fr`, `en`, `ar`, `ru`,
`uk`) : on lit une ligne, on la répète six fois.

| Fichier | État attendu | Erreur typique | Cause et correction |
| --- | --- | --- | --- |
| `sitemap.xml` (index) | Réussite, 30 fichiers | « Impossible de lire » | `/sitemap.xml` ne répond pas 200 → `curl -sI` ; cache 10 min, recharger après `invalidateSitemapCache()` |
| `pages-<lang>.xml` | 8 URL, toutes dans la langue | 7 au lieu de 8 | un formulaire retiré de `STATIC_PUBLIC_PATHS` dans `server/seo.ts` |
| | | URL d'une autre langue | la fonction `localizedEntry` a été contournée par `sitemapEntry` |
| | | `lastmod` absent sur toutes | `site_pages` vide ou base en panne au calcul (le fichier n'est alors pas mis en cache) |
| `kurumsal-<lang>.xml` | 5 URL, `x-default` → `/tr/…` | `x-default` vers `fr` | le repli institutionnel est le **turc** (`fallback: "tr"`) |
| `yasal-<lang>.xml` | 4 URL, `x-default` → `/fr/…` | `x-default` vers `tr` | le repli légal est le **français** (`fallback: "fr"`) |
| `blog-<lang>.xml` | 0 URL seulement si aucun article n'est traduit | articles en double | un article publié avec `body_<lang>` non vide apparaît ; vider la colonne retire l'URL |
| | | article manquant dans une langue traduite | colonne `body_<lang>` vide ou espaces : le calcul exige un texte non vide |
| `urunler-<lang>-1.xml` | = nombre de fiches **actives** | moins que prévu | `products.active = false` retire la fiche (voulu) |
| | | plus que prévu | fiches en doublon de `stock_code` : l'URL canonique est `stock_code`, deux fiches au même code donnent deux fois la même URL |
| | | fichier > 50 000 URL | `PRODUCTS_PER_FILE` (7 000) dépassé : le découpage doit être revu |
| `urunler-<lang>-2.xml` | n'existe pas aujourd'hui | 404 déclaré dans l'index | l'index annonce les tranches d'après `countActiveProducts()` ; base en panne → une seule tranche annoncée |

### 3.1 Les trois contrôles manuels qui valent le détour

1. **Cohérence des langues** (déjà dans le script) : dans
   `pages-fr.xml`, `grep '<loc>' | grep -v '/fr'` doit être vide.
2. **Couverture du catalogue** : `urunler-<lang>-1.xml` doit compter exactement
   le nombre de fiches actives :

   ```sql
   SELECT count(*) FROM products WHERE active;
   ```
3. **Alternates d'une page** : prendre une URL de `kurumsal-fr.xml` dans le
   sitemap, ouvrir la page, vérifier que `<link rel="alternate" hreflang=…>`
   cite les mêmes langues que le sitemap (les deux viennent de
   `alternatesFor`, mais un rendu de page en panne peut diverger).

---

## 4. Tableau de suivi (à remplir après chaque mise en ligne)

| Date | Version | `/sitemap.xml` | Fichiers lus | URL découvertes | Indexées | Anomalies | Action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| | | | /30 | | | | |

Règles de lecture :

- **Découvertes** suit le sitemap de près (quelques jours) ; **indexées** suit
  avec des semaines de retard et ne monte jamais à 100 % : c'est normal.
- Une chute brutale des URL découvertes d'un fichier = un fichier qui ne répond
  plus ou un nom qui a changé → `./scripts/check-sitemap.sh`.
- Beaucoup de « Explorée, actuellement non indexée » sur `urunler-*` est le
  comportement attendu d'un catalogue de 21 000 URL : Google échantillonne.
  Ce qui compte est que la tendance monte et que les fiches importantes
  (plateformes M113, M60, HMMWV…) soient indexées — les demander une fois par
  « Inspection de l'URL » quand une fiche clé manque.

---

## 5. Dépannage

| Symptôme | Vérifier |
| --- | --- |
| « Impossible de lire le sitemap » | `curl -s -o /dev/null -w '%{http_code} %{content_type}' https://…/sitemap.xml` → 200 + `application/xml` |
| Fichier déclaré mais 404 | `./scripts/check-sitemap.sh` ; le nom doit exister dans `sitemapFile()` (`server/seo.ts`) |
| Toutes les URL d'un fichier en « Autre page avec balise canonique » | la page redirige (301) : `permanentRedirectFor()` renvoie une autre URL |
| Aucun `lastmod` | base indisponible pendant le calcul ; le fichier n'est pas mis en cache, il se recalcule |
| Un fichier reste figé après une correction | cache de 10 min + `Cache-Control: max-age=600` ; `invalidateSitemapCache()` est appelé par les écritures admin |
| Le sitemap local diffère de la production | `SITE_URL` : les URL absolues en dépendent (défaut `https://semelsavunma.com.tr`) |

---

## 6. Après la bascule du domaine

1. `./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564` → tout `OK`.
2. Soumettre `sitemap.xml` (§ 2.1) si ce n'est pas déjà fait pour ce domaine.
3. Demander l'indexation des 6 pages d'accueil (`/tr`, `/fr`, `/en`, `/ar`,
   `/ru`, `/uk`) via « Inspection de l'URL », une par langue.
4. Remplir la première ligne du tableau § 4 et la relire à J+7 et J+30.
