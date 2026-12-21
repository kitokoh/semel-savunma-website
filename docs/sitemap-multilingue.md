# Sitemap multilingue — structure, sources et vérification

Ce document décrit ce que sert le site en matière de sitemap depuis le découpage
du 16 décembre 2026, comment il est construit et comment le vérifier après une
mise en ligne. Il remplace la description d'un fichier unique
`/sitemap.xml` de ~17 000 URL (voir `README.md` § 3).

## 1. Ce qui est servi

Un **index** et des **fichiers**, un par langue et par nature de page.

| Adresse | Contenu | Source |
| --- | --- | --- |
| `/sitemap-informations.xml` | seul fichier annoncé dans `robots.txt`, deux politiques dans chacune des six langues | calculé |
| `/sitemap.xml` | index `<sitemapindex>` disponible pour les contrôles de couverture | calculé |
| `/sitemap-xml/pages-<lang>.xml` | accueil, société, capacités, catalogue, contact, blog, formulaires (`/iletisim-formu`, `/iade-ve-iptal-formu`) | `ROUTES` + `site_pages.updated_at` |
| `/sitemap-xml/kurumsal-<lang>.xml` | pages institutionnelles `/kurumsal/<slug>` | `INSTITUTIONAL` (code) |
| `/sitemap-xml/yasal-<lang>.xml` | pages légales `/yasal/<slug>` | contenus légaux (code) |
| `/sitemap-xml/blog-<lang>.xml` | articles publiés **dans cette langue** | `blog_posts` (statut `published`) |
| `/sitemap-xml/urunler-<lang>-<n>.xml` | fiches produit actives, tranche `n` | `products` (`active = true`) |

Langues : `tr`, `fr`, `en`, `ar`, `ru`, `uk`. Soit **30 fichiers** aujourd'hui
(6 pages + 6 institutionnels + 6 légaux + 6 blog + 6 catalogue).

Le préfixe `/sitemap-xml/` est imposé par le routeur du serveur Hono (un motif
`/sitemap-:file` n'y est pas résolu). Un fichier de sitemap peut vivre à
n'importe quelle adresse : seule celle de l'index est conventionnelle.

## 2. Règles appliquées

- **Une langue par fichier** : une URL d'un fichier `pages-fr.xml` est une URL
  `/fr/...`, jamais une autre langue. Search Console lit donc les volumes par
  langue et par type de page séparément.
- **Alternates conservés** : chaque URL de `pages`, `kurumsal`, `yasal` et
  `blog` déclare ses `hreflang` (toutes les langues où la page existe vraiment)
  et son `x-default` — `tr` pour le blog et l'institutionnel, `fr` pour le légal.
  Une seule langue listée par fichier, mais toutes les versions connues.
- **Pas de contenu dupliqué** : un article traduit en six langues apparaît dans
  les six fichiers `blog-*` ; une langue non rédigée n'a pas d'entrée et retombe
  sur le turc (jamais déclarée comme page distincte).
- **Catalogue sans alternates** : 21 384 URL × 6 liens feraient 128 000 lignes
  pour un gain nul — la fiche déclare déjà ses alternates dans son HTML.
- **Tranches** : `PRODUCTS_PER_FILE = 7 000` fiches par fichier de langue, soit
  42 000 URL au maximum, sous la limite de 50 000. Avec 3 564 fiches actives,
  une seule tranche par langue suffit ; l'index en annonce automatiquement
  d'autres si le catalogue dépasse 7 000 références.
- **`lastmod` réel seulement** : `products.updated_at` pour les fiches,
  `site_pages.updated_at` pour les pages fixes. Une page institutionnelle ou
  légale vit dans le code, sans ligne en base : elle reste sans `lastmod`
  plutôt que d'inventer une date.
- **Base indisponible** : un fichier calculé sur une base en panne n'est pas mis
  en cache (il serait tronqué) et l'index reste servi sans `lastmod` plutôt que
  de renvoyer une 500.
- **Cache** : 10 minutes en mémoire, vidé par `invalidateSitemapCache()` après
  toute écriture (fiche catalogue, page CMS, article). L'en-tête HTTP est
  `Cache-Control: public, max-age=600`.

## 3. Vérification après mise en ligne

```sh
BASE=https://semelsavunma.com.tr
for p in /robots.txt /sitemap-informations.xml /sitemap.xml /sitemap-xml/pages-fr.xml \
         /sitemap-xml/kurumsal-ar.xml /sitemap-xml/yasal-en.xml \
         /sitemap-xml/blog-ru.xml /sitemap-xml/urunler-uk-1.xml; do
  printf '%s -> ' "$p"
  curl -s -o /dev/null -w '%{http_code} %{content_type}\n' "$BASE$p"
done
```

Chaque plan doit répondre en XML avec le statut `200`. Le fichier `robots.txt`
est en texte brut. Un fichier inconnu comme `/sitemap-xml/nimporte.xml` doit
répondre `404`. Suivre la [procédure Search Console](verification-search-console-sitemap.md)
pour le seul fichier annoncé, `/sitemap-informations.xml`.

Contrôles de couverture et de cohérence :

```sh
curl -s $BASE/sitemap.xml | grep -c '<loc>'                     # 30 fichiers
curl -s $BASE/sitemap-xml/urunler-tr-1.xml | grep -c '<loc>'    # = fiches actives
curl -s $BASE/sitemap-xml/pages-fr.xml | grep '<loc>' | grep -v '/fr' # doit être vide
```

`seo.sitemapUrls()` (dans `server/seo.ts`) rend la liste complète des URL, tous
fichiers confondus, sans doublon — utilisée par les tests.

## 3 bis. Script de contrôle automatique

`scripts/check-sitemap.sh` fait le tour complet et sort en erreur (code 1) si un
contrôle ne passe pas :

```sh
./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564   # production
./scripts/check-sitemap.sh http://127.0.0.1:4178 3564          # version locale
```

Le script vérifie l'unicité de l'annonce dans `robots.txt` et les douze URL
du fichier d'information. Si le serveur de test génère des URL avec une autre
origine, préciser `CANONICAL_ORIGIN` au lancement du contrôle.

Il contrôle également `/llms.txt`, les doublons dans l'index et les réponses
XML de chaque fichier. Il vérifie leur langue, la limite de 50 000 URL par
fichier et le total des fiches actives dans les six langues si le nombre
attendu est fourni. Un nom inconnu doit renvoyer le statut `404`.

Pour les fichiers enfants, le script reprend les chemins de l'index et les
interroge sur la base testée. La variable `SITE_URL` permet de choisir un autre
hôte de lecture. Elle est indépendante de l'origine canonique attendue.

## 4. Où c'est testé

`server/seo.test.ts` (§ « sitemap », 7 tests) : structure de l'index, une langue
par fichier, alternates et `x-default`, découpage du catalogue et décalage des
tranches, annonce de plusieurs tranches au-delà de 7 000 fiches, refus d'un nom
inconnu, absence de doublon, et invalidation du cache après une écriture.

`server/_core/serve.test.ts` couvre le fichier `informational` (politiques de
confidentialité uniquement) et `robots.txt`.
