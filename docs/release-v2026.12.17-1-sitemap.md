# Release `v2026.12.17-1` — sitemap découpé en index + 30 fichiers

Préparée le **17 décembre 2026**. Ce document est le dossier de la release :
ce qu'elle contient, ce qu'elle ne contient pas, comment la créer et comment la
vérifier après déploiement. **Rien n'est créé ni poussé** : le tag et la release
GitHub restent à faire, par vous (voir § 6).

---

## 1. Pourquoi cette release

La production (`semelsavunma.com.tr`) sert le nouveau site depuis `v2026.12.16-6`
(`a57203c`) : `/api/health` répond `{"ok":true}`, `/sitemap.xml` répond 200. Mais
elle sert encore le **sitemap en un seul fichier** de 21 492 URL et 2,8 Mo, avec
deux conséquences mesurées le 17/12/2026 :

- Search Console ne peut pas distinguer catalogue, blog, pages fixes et pages
  légales : tout arrive sous une seule source ;
- le blog n'y est présent qu'à **3 articles** (18 URL = 3 × 6 langues) : c'est
  l'état de la base de production, pas un défaut du sitemap (voir
  `docs/controle-sitemap-production-2026-12-17.md`, § 5).

Cette release déploie le découpage en **index + 30 fichiers** (un par langue et
par nature de page), avec découpage automatique du catalogue par tranches de
7 000 fiches.

## 2. Contenu exact — 5 fichiers modifiés, aucune migration

| Fichier | Ce qu'il apporte |
| --- | --- |
| `server/seo.ts` | `sitemapXml()` devient un `<sitemapindex>` ; nouvelle `sitemapFile(name)` (pages / kurumsal / yasal / blog / urunler par langue et par tranche) ; `sitemapUrls()` pour la couverture ; cache vidé par `invalidateSitemapCache()` |
| `server/db.ts` | `listProductSitemapChunk(offset, limit)` et `countActiveProducts()` |
| `server/_core/serve.ts` | route `/sitemap-xml/:file` (200 `application/xml`, 404 sur nom inconnu) |
| `server/seo.test.ts` | 7 tests sitemap réécrits (index, langue unique, alternates, tranches, refus d'un nom inconnu, sans doublon, cache) |
| `README.md` | section sitemap et « vérifier après mise en ligne » mises à jour |

**Aucune migration Drizzle, aucun changement de schéma, aucune donnée touchée.**
La production est à `applied: 56, expected: 56` : cette release ne change rien à
ce compte.

## 3. Ce qui n'est PAS dans cette release (et ne doit pas l'être)

Le répertoire de travail contient d'autres modifications, **volontairement
exclues** : elles n'ont pas été relues et ne concernent pas le sitemap.

- `client/src/pages/admin/AdminIntegrations.tsx`, `client/src/pages/admin/ProductionBackupPanel.tsx`
- `drizzle/schema.ts`, `drizzle/migrations/0055_backup_administration.sql`, `drizzle/migrations/meta/_journal.json`
- `server/routers.ts`, `server/routers.test.ts`, `server/services/production-backups.ts`
- `scripts/backup-production.sh`, `docs/production-backups.md`
- `.ssr.sh`, `probe-i18n.cjs` (fichiers de travail, à ne pas committer)
- `docs/catalogue-produits-analyse.md`, `docs/release-v2026.12.16-2-etat.md`

Deux documents accompagnent la release sans être du code : `docs/sitemap-multilingue.md`
et `docs/verification-search-console-sitemap.md`. Le script
`scripts/check-sitemap.sh` sert à la vérification post-déploiement. Les trois
peuvent partir avec la release — ils ne modifient aucun comportement.

## 4. Le patch est vérifié

Le patch a été appliqué sur **`origin/main`** (`23c450b`) dans un worktree
détaché, la suite complète y a été relancée, puis le commit a été créé et
exporté. Le worktree a été supprimé ; il ne reste que le patch.

Patch prêt à appliquer : **`release-v2026.12.17-1-sitemap.patch`** (commit
`8d7ffca`, 9 fichiers, +1 093 / −110).

```sh
git apply --check release-v2026.12.17-1-sitemap.patch   # doit être silencieux
```

## 5. Vérifications

| Contrôle | Commande | Résultat attendu |
| --- | --- | --- |
| Typecheck | `pnpm typecheck` | aucune erreur |
| Tests | `pnpm test` | 256 tests, 18 fichiers |
| i18n | `pnpm i18n:check` | 6 langues complètes |
| Migrations | `pnpm vitest run scripts` / `check-migrations` | journal cohérent, 56 migrations |
| Build | `pnpm build` | `dist/` produit sans erreur |

### 5 bis. Résultats obtenus sur `origin/main` + patch (17/12/2026)

| Contrôle | Commande | Résultat |
| --- | --- | --- |
| Typecheck | `tsc --noEmit` | ✅ aucune erreur |
| Tests | `vitest run` | ✅ **261 tests / 20 fichiers** (dont les 7 tests sitemap) |
| i18n | `scripts/check-i18n.mjs` | ✅ 6 langues × 1 014 clés, aucune manquante |
| Migrations | `scripts/check-migrations.mjs` | ✅ journal cohérent, 57 migrations |
| Build | `vite build` + `build-server.mjs` | ✅ `dist/index.js` (1,5 Mo) |
| Sitemap servi | `dist/index.js` sur `:4185` | ✅ `<sitemapindex>`, **30 fichiers**, 21 576 URL |
| Détail | `scripts/check-sitemap.sh` | ✅ pages 8 × 6, kurumsal 5 × 6, yasal 4 × 6, blog 15 × 6, catalogue 3 564 × 6 ; nom inconnu → 404 |

Le contrôle local a été lancé contre la **base de développement** (3 564 fiches,
15 articles) : c'est ce qui explique que le blog y compte 15 articles × 6 langues,
contre 3 × 6 en production aujourd'hui.

## 6. Créer la release (à faire par vous)

```sh
# 1. Se mettre sur main à jour, puis appliquer le patch du sitemap
git switch main
git pull --ff-only origin main

git am release-v2026.12.17-1-sitemap.patch   # applique le commit tel quel
# (ou, pour relire avant de committer :)
#   git apply release-v2026.12.17-1-sitemap.patch
#   git add README.md server/ scripts/check-sitemap.sh docs/
#   git commit -m "feat(seo): sitemap en index et fichiers par langue et par nature de page"

# 2. Rien d'autre à ajouter : le patch ne contient que les 9 fichiers de la release

# 3. Pousser main (la CI tourne : typecheck, i18n, migrations, tests, build)
git push origin main

# 4. Tag et release (le déploiement VDS part d'une release publiée)
git tag -a v2026.12.17-1 -m "Sitemap en index + 30 fichiers (pages, kurumsal, yasal, blog, catalogue par tranches)"
git push origin v2026.12.17-1
gh release create v2026.12.17-1 --title "v2026.12.17-1 — sitemap découpé" \
  --notes-file docs/release-v2026.12.17-1-sitemap.md
```

`v2026.12.16-7` est **déjà pris** (tag sur `e8ae448`, branche
`codex/mobile-stock-view-and-apk-domain`, non fusionnée) : c'est pour cela que
cette release prend le numéro du jour, `v2026.12.17-1`.

## 7. Après déploiement — vérification, dans cet ordre

```sh
# 1. Le site répond et la base est à jour
curl -s https://semelsavunma.com.tr/api/health

# 2. Contrôle complet du sitemap (30 fichiers, langue unique, catalogue complet)
./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564
```

Attendu : `/sitemap.xml` en `<sitemapindex>`, **30 fichiers**, `OK` sur chacun,
`21 384 URL produit = 3 564 fiches × 6 langues`, `404` sur un nom inconnu.

Puis :

1. **Search Console → Sitemaps** : l'index est déjà soumis ; attendre le
   rafraîchissement (jusqu'à 48 h) et vérifier que les 30 fichiers apparaissent.
2. **Pages → Sitemap** : les sources doivent se séparer en 5 familles (§ 2.2 de
   `docs/verification-search-console-sitemap.md`).
3. **Blog** : le fichier `blog-tr.xml` doit contenir les **15** articles publiés.
   S'il n'en contient que 3, la production ne tourne pas sur la version déployée
   ou le cache de 10 min n'a pas expiré — relancer le contrôle après 10 min.
4. Remplir la première ligne du tableau de suivi (§ 4 de la fiche Search Console).

## 8. Retour arrière

Le découpage ne touche ni la base ni les données : un retour arrière consiste à
redéployer le tag précédent (`v2026.12.16-6`) via l'action de déploiement. Les
30 fichiers disparaissent alors (404) et `/sitemap.xml` redevient le fichier
unique ; Search Console le signale comme « impossible de lire » pendant la
fenêtre, sans perte d'indexation des pages elles-mêmes.
