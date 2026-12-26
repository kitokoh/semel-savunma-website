# Audit SEO & GEO — Semel Savunma (mission du 26 décembre 2026)

Périmètre : `https://semelsavunma.com` (site canonique), dépôt
`kitokoh/semel-savunma-website`, branche de travail `feat/global-product-search`
(PR #189 — recherche globale produit/NSN). Branche de mission :
`seo/geo-audit-mission`.

Objectif : référencement Google **et** visibilité dans les moteurs de réponse
(ChatGPT, Perplexity, Gemini, Claude) — pages fixes et fiches produit.

---

## 1. Ce qui est déjà en place (constaté dans le code et en production)

| Domaine | État | Preuve |
| --- | --- | --- |
| Rendu HTML côté serveur | Complet : titre, description, canonical, hreflang (6 langues), Open Graph, Twitter Card, JSON-LD, corps pré-rendu | `server/seo.ts` (`renderPageAsync`, `renderPage`, `renderProductPage`) |
| Sitemap | Index + fichiers par langue et par nature (pages, institutionnel, légal, blog, catalogue par tranches de 7 000) | `/sitemap.xml`, `/sitemap-xml/*.xml` → 200 |
| robots.txt | Espaces privés exclus, crawlers IA autorisés nommément (GPTBot, PerplexityBot, ClaudeBot, Google-Extended, CCBot…), `OAI-SearchBot`/`Claude-SearchBot` limités aux pages de politiques | `/robots.txt` → 200 |
| llms.txt | Présent, avec faits clés, pages, règles commerciales | `/llms.txt` → 200 |
| Données structurées | `Organization`, `BreadcrumbList`, `Product` (NSN/P/N/code stock en `additionalProperty`), `CollectionPage` (catalogue), `FAQPage` (accueil), `LocalBusiness` (contact), `BlogPosting` | `server/seo.ts` |
| Fiches produit | URL canonique par code stock, 301 depuis NSN/ancien slug, 404 réel sur code inconnu, `noindex, follow` sur catalogue filtré (`?q=`, `?kategori=`, `?sayfa=`) | `permanentRedirectFor`, `isKnownPublicPath`, `serve.ts` |
| Hreflang | 6 langues + `x-default`, cohérent avec le canonical | `alternatesFor` |
| 404 | Page localisée, `noindex, follow`, liens de sortie | `renderNotFoundPage` |
| Performance | Préchargement LCP, polices non bloquantes, cache immuable sur assets hachés, code admin/portail en lazy | `client/index.html`, `serve.ts` |

Conclusion : la base technique est solide. Les écarts restants sont peu nombreux
mais à fort impact.

---

## 2. Écarts constatés

### P0 — Exploitation (hors code, à faire sur le serveur)

1. **`SITE_URL` en production vaut `https://semelsavunma.com.tr`** alors que le
   domaine canonique est `https://semelsavunma.com` (le défaut du code est
   correct, `.env.production.example` aussi). Conséquence mesurée le 26/12 :
   - `https://semelsavunma.com/en/urunler` renvoie
     `canonical: https://semelsavunma.com.tr/en/urunler` et des `hreflang` en
     `.com.tr` ;
   - `/sitemap.xml` et `/sitemap-xml/urunler-en-1.xml` listent des `<loc>` en
     `.com.tr` ;
   - `/llms.txt` pointe vers `.com.tr` ;
   - or `.com.tr` redirige en 301 vers `.com` → boucle de canonical
     (`.com` → canonical `.com.tr` → 301 → `.com`). Google peut ignorer le
     canonical et les sitemaps, et les moteurs de réponse citent une URL qui
     redirige.
   - **Correctif** : dans `/opt/semel/.env` sur le serveur, mettre
     `SITE_URL=https://semelsavunma.com`, redémarrer le conteneur, puis
     vérifier `curl -s https://semelsavunma.com/en/urunler | grep canonical`
     et `curl -s https://semelsavunma.com/sitemap.xml | head`.
2. **Resoumettre les sitemaps dans Search Console** après le correctif
   (`/sitemap-informations.xml` est le seul déclaré dans `robots.txt` ; vérifier
   aussi la couverture de `/sitemap.xml`). Procédure :
   `docs/verification-search-console-sitemap.md`.
3. **Vérifier l'indexation** : `site:semelsavunma.com` et inspection d'URL sur
   une fiche produit EN et FR après redéploiement.

### P1 — Code (implémenté dans cette mission)

4. **`/llms-full.txt` absent (404)** : les moteurs de réponse qui suivent la
   convention `llms.txt` + `llms-full.txt` n'ont pas de version détaillée.
   → Ajout de `llmsFullTxt()` dans `server/seo.ts` et de la route dans
   `server/_core/serve.ts` (texte brut, cache 1 h).
5. **Pas de `WebSite` + `SearchAction` dans le JSON-LD** : la recherche interne
   (`/urunler?q=`) n'est pas déclarée comme sitelinks searchbox.
   → Ajout du nœud `WebSite` avec `potentialAction: SearchAction` sur l'accueil.
6. **Résultats de la recherche globale non crawlables** : dans
   `GlobalProductSearch.tsx`, chaque résultat ouvre la fiche par un `onClick`
   (`onOpen(code)`) et non par un `<Link href>` — un crawler ne voit aucun lien
   vers `/urun/<code>` depuis la recherche.
   → Chaque résultat porte un `<Link href="/{locale}/urun/{code}">` réel.
7. **Maillage interne du pré-rendu** : l'accueil ne lie aucune fiche produit
   (seul `/urunler` en lie 24). → Ajout de liens vers des fiches et familles
   depuis le corps pré-rendu de l'accueil.

### P2 — Suivi / amélioration continue

8. **Core Web Vitals** : mesurer LCP/INP/CLS sur mobile (PageSpeed Insights) sur
   l'accueil, `/urunler` et une fiche produit ; suivre dans Search Console →
   Signaux Web essentiels.
9. **Contenu des fiches** : 1 847 fiches sans photo, 1 409 sans NSN, 2 259 sans
   P/N, 2 050 sans nom ukrainien (voir `docs/audit-seo-fiches.md`). Prioriser
   les fiches avec NSN (requêtes à forte intention).
10. **Titres > 60 caractères** (1 996 fiches) : le NSN est déjà retiré du titre
    quand il déborde (`productTitle`) ; contrôler les restants.
11. **E-E-A-T** : ajouter une page « À propos / équipe / certifications » liée
    depuis le pied de page si le contenu existe ; sinon, publier des articles
    de blog techniques (NSN, plateformes) pour l'autorité thématique.
12. **Suivi des citations IA** : interroger mensuellement ChatGPT/Perplexity/
    Gemini sur « Semel Savunma NSN », « M113 spare parts Konya » et noter les
    citations ; suivre les mentions de marque.

---

## 3. Tableau des tâches (impact / effort)

| # | Tâche | Priorité | Impact | Effort | Statut |
| --- | --- | --- | --- | --- | --- |
| 1 | `SITE_URL=https://semelsavunma.com` en prod + redéploiement | P0 | Très élevé | Faible | À faire (exploitation) |
| 2 | Resoumettre les sitemaps dans Search Console | P0 | Élevé | Faible | À faire (exploitation) |
| 3 | Vérifier l'indexation (inspection d'URL, `site:`) | P0 | Moyen | Faible | À faire (exploitation) |
| 4 | `/llms-full.txt` | P1 | Élevé (GEO) | Faible | **Fait** |
| 5 | `WebSite` + `SearchAction` JSON-LD | P1 | Moyen | Faible | **Fait** |
| 6 | Liens `<Link>` crawlables dans la recherche globale | P1 | Élevé | Faible | **Fait** |
| 7 | Liens vers fiches/familles dans le pré-rendu de l'accueil | P1 | Moyen | Faible | **Fait** |
| 8 | Core Web Vitals (mesure + suivi) | P2 | Moyen | Moyen | À faire |
| 9 | Compléter les fiches (photo, NSN, P/N, UK) | P2 | Élevé | Élevé | À faire (données) |
| 10 | Titres > 60 caractères restants | P2 | Moyen | Moyen | À faire (données) |
| 11 | E-E-A-T (page équipe/certifications, blog technique) | P2 | Moyen | Moyen | À faire (contenu) |
| 12 | Suivi mensuel des citations IA | P2 | Moyen | Faible | À faire |

---

## 4. Vérification après déploiement

```sh
BASE=https://semelsavunma.com
for p in /robots.txt /llms.txt /llms-full.txt /sitemap.xml \
         /sitemap-informations.xml /sitemap-xml/pages-fr.xml \
         /sitemap-xml/urunler-en-1.xml; do
  printf '%s -> ' "$p"
  curl -s -o /dev/null -w '%{http_code} %{content_type}\n' "$BASE$p"
done
# Le canonical doit être en .com, jamais en .com.tr :
curl -s $BASE/en/urunler | grep -o '<link rel="canonical"[^>]*>'
curl -s $BASE/sitemap.xml | grep -c 'semelsavunma.com.tr'   # doit être 0
```

---

## 5. Reste à faire

- **Exploitation** : appliquer `SITE_URL=https://semelsavunma.com` sur le
  serveur, redéployer, resoumettre les sitemaps, vérifier l'indexation.
- **Données** : compléter les fiches sans photo / NSN / P/N / nom ukrainien.
- **Contenu** : E-E-A-T (page équipe/certifications, articles techniques).
- **Suivi** : Core Web Vitals et citations dans les moteurs de réponse IA.
