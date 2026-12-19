# Contrôle du sitemap en production — 17 décembre 2026

Rapport du contrôle lancé **après le déploiement** annoncé (`v2026.12.17-3`), et
comparaison avec l'état d'avant. La conclusion est simple et il faut la dire
d'abord : **le découpage n'est pas en production**. Le contrôle est en échec sur
un point, et c'est exactement celui qu'on attendait.

Mesures faites entre 11 h 35 et 11 h 40 (heure d'Istanbul, GMT+3).

---

## 1. Ce que sert le domaine maintenant

| Adresse | Réponse | Lecture |
| --- | --- | --- |
| `/api/health` | `200` `{"ok":true,"db":{"status":"ok","applied":58,"expected":58},"version":{"app":"dev","commit":"local"}}` | le site tourne, base à jour (58 migrations) ; l'identifiant de version est `dev`/`local`, donc le conteneur ne connaît pas son tag |
| `/sitemap.xml` | `200` · 2 853 945 octets · `<urlset>` | **ancien fichier unique**, toujours |
| `/sitemap-xml/pages-fr.xml` | `404` | le découpage n'existe pas en production |
| `/robots.txt` | `200`, `Sitemap: …/sitemap.xml` | inchangé |
| `/llms.txt` | `200` | inchangé |
| `/llms-full.txt` | `404` | — |
| `/tr/urunler` | `200` | — |

## 2. Comparaison avec l'état d'avant

| Mesure | Avant (17/12, ~10 h) | Après (`v2026.12.17-3`) | Écart |
| --- | --- | --- | --- |
| Format de `/sitemap.xml` | `<urlset>` | `<urlset>` | **aucun** |
| Taille | 2 853 945 o | 2 853 945 o | **0 octet** |
| `<loc>` | 21 492 | 21 492 | **0** |
| `<lastmod>` | 21 432 | 21 432 | 0 |
| `hreflang` | 720 | 720 | 0 |
| Catalogue (`/urun/`) | 21 384 | 21 384 | 0 |
| Blog | 18 (3 articles × 6) | 18 (3 articles × 6) | 0 |
| Institutionnel (`/kurumsal/`) | 30 (5 × 6) | 30 | 0 |
| Légal (`/yasal/`) | 24 (4 × 6) | 24 | 0 |
| Fichiers `/sitemap-xml/` | 404 | 404 | 0 |

**Le sitemap est identique à l'octet près.** Les 58 migrations et le
redémarrage (uptime 30 s au moment du contrôle) montrent que quelque chose a
bien été déployé — mais ce n'est pas le découpage du sitemap.

## 3. Pourquoi

Le commit qui porte le découpage est **`8d7ffca`**, préparé dans le patch
`release-v2026.12.17-1-sitemap.patch`. Il n'est pas dans `main` :

```
origin/main = 21fea80  (Merge PR #27 — verify-deployed-release-identity)
git show origin/main:server/seo.ts | grep -c sitemapFile   →   0
git ls-tree origin/main | grep sitemap                     →   (rien)
```

Autrement dit : la release publiée à 08:17 UTC ne contient pas ce travail. Elle
ne pouvait donc pas le déployer. Le patch est prêt et vérifié (§ 5 bis du
dossier de release), il attend seulement d'être appliqué et poussé.

## 4. Résultat du contrôle automatique

```sh
./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564
```

```
Portes d'entrée
  OK   /robots.txt → 200
  OK   /sitemap.xml → 200
  OK   /llms.txt → 200
  OK   robots.txt déclare https://semelsavunma.com.tr/sitemap.xml

Index
  KO   /sitemap.xml est encore l'ancien fichier unique (<urlset>) — le découpage n'est pas déployé
  info 21492 URL de pages à contrôler une par une
  OK   aucun fichier déclaré deux fois

Pages (échantillon de l'ancien sitemap unique)
  OK   /tr → 200
  OK   /tr/kurumsal/arge → 200
  OK   /tr/yasal/mesafeli-satis-sozlesmesi → 200
  OK   /tr/blog/nsn-nedir-nasil-okunur → 200
  OK   /tr/urun/0001802509 → 200

Catalogue
  OK   21384 URL produit = 3564 fiches × 6 langues
  info 21492 URL de pages au total (ancien fichier unique)

Garde-fou
  OK   nom inconnu → 404

Bilan : au moins un contrôle a échoué (voir les lignes KO).
```

Un seul `KO`, celui du format. Tout le reste est bon : les 21 492 URL déclarées
existent, le catalogue est complet (3 564 fiches × 6 langues), les pages
légales et institutionnelles sont là, le garde-fou 404 fonctionne.

## 5. L'écart du blog : trouvé

**Conclusion : ce ne sont pas 3 articles sur 15 qui sont publiés. Ce sont
15 articles sur 15, dans la base de développement. La production en sert 3
parce que sa base contient 3 articles — et la cause est un script de seed
lancé localement, sans que les 12 articles soient jamais passés en production.**

### 5.1 Le mécanisme

`scripts/seed-blog-equilibrage.ts` (depuis remplacé par `scripts/seed-blog-depot.ts`)
insérait 12 articles, tous `status: published`,
avec `publishedAt: new Date()` — **la date du jour où le script est lancé**,
pas une date éditoriale. Sur la base de développement :

```
slug                                    published_at
kritik-parca-stogu-nasil-kurulur        2026-12-16 07:02:09+00
prototipten-seriya-uretime              2026-12-16 07:02:09+00
…
blog-lansmani-neden-yaziyoruz           2026-12-15 13:40:21+00
nsn-nedir-nasil-okunur                  2026-12-12 12:23:13+00   ← migration 0052
yerlilestirme-neden-baslar              2026-12-06 12:23:13+00   ← migration 0052
tedarik-zinciri-ve-teslim               2026-11-29 12:23:13+00   ← migration 0052
```

Les trois articles de `drizzle/migrations/0052_blog.sql` ont une date calculée
`now() - interval`, donc **antérieure** au passage de la migration. Les douze
du script portent l'heure du seed. C'est exactement la ligne de partage.

### 5.2 Ce que sert la production

```
GET /trpc/blog.list?input={"locale":"tr","limit":100}
→ 3 articles : nsn-nedir-nasil-okunur, yerlilestirme-neden-baslar, tedarik-zinciri-ve-teslim
→ catégories : catalogue 1, uretim 1, kalite 0, tedarik 1, mevzuat 0
```

Les 12 slugs du script répondent **404 sur les six langues**
(`/tr/blog/kritik-parca-stogu-nasil-kurulur`, `/fr/…`, `/en/…`, `/ar/…`,
`/ru/…`, `/uk/…`). Le sitemap ne fait donc que refléter la base de production :
18 URL = 3 × 6, c'est **cohérent**, pas un bug du découpage.

### 5.3 La preuve du décalage des bases

| Indice | Développement | Production |
| --- | --- | --- |
| Articles `published` | 15 (+1 brouillon) | 3 |
| `published_at` de `nsn-nedir-nasil-okunur` | 2026-12-12 12:23 UTC | **2026-12-13** (JSON-LD `datePublished`) |
| Catégorie de `nsn-nedir-nasil-okunur` | `catalogue` | autre (la requête renvoie `catalogue: 1` sur un autre slug) |
| Migrations | 58 / 58 | 58 / 58 |

Mêmes 58 migrations des deux côtés, contenus différents : les deux bases ont
divergé après le passage de `0052`, pas avant. La production n'a **jamais reçu**
le seed d'équilibrage.

### 5.4 Ce qu'il ne faut pas faire

Ne pas relancer l'ancien `scripts/seed-blog-equilibrage.ts` (supprimé du dépôt) : il
daterait les 12 articles « maintenant », ce qui les placerait en tête du blog
devant des articles réellement plus anciens, et il ne pose pas les dates
éditoriales. Il refuse les slugs déjà présents, mais n'est pas idempotent sur
les dates.

### 5.5 Ce qu'il faut faire, et qui n'est pas à moi de décider

1. **Choisir la date de chaque article** (ou accepter une date de mise en ligne
   réelle, échelonnée) — c'est une décision éditoriale, pas technique.
2. Écrire un seed **idempotent** avec dates explicites (`ON CONFLICT (slug) DO
   NOTHING` + `published_at` fourni par article), et le faire tourner sur la
   production.
3. Vérifier après coup `GET /trpc/blog.list` → 15 articles, puis relancer
   `./scripts/check-sitemap.sh` : le blog doit passer à 90 URL (15 × 6).

## 6. Ce qu'il reste à faire, dans l'ordre

1. Appliquer et pousser le patch du sitemap (dossier de release, § 6) :

   ```sh
   git switch main && git pull --ff-only origin main
   git am release-v2026.12.17-1-sitemap.patch
   git push origin main
   ```

2. Publier la release avec `[deploy-production]` (le prochain numéro libre est
   **`v2026.12.17-4`** : `-1`, `-2` et `-3` sont pris ce matin).
3. Relancer `./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564` :
   attendu cette fois `OK /sitemap.xml est un <sitemapindex>`, **30 fichiers**,
   `Bilan : tout est conforme.`
4. Comparer le nouveau fichier `blog-tr.xml` avec ce que sert la production :
   aujourd'hui **3 articles**, donc 18 URL — et c'est normal (§ 5). Il passera à
   90 URL le jour où les 12 articles du seed seront publiés en production.
5. Remplir la première ligne du tableau de suivi de
   `docs/verification-search-console-sitemap.md`.
