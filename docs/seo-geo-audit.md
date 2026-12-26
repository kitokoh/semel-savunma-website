# Audit SEO & GEO — Semel Savunma (mission du 26 décembre 2026)

Périmètre : `https://semelsavunma.com` (site canonique), dépôt
`kitokoh/semel-savunma-website`, branche de travail `feat/global-product-search`
(PR #189 — recherche globale produit/NSN). Branche de mission :
`seo/geo-audit-mission`.

Objectif : référencement Google **et** visibilité dans les moteurs de réponse
(ChatGPT, Perplexity, Gemini, Claude) — pages fixes et fiches produit.

---

## 1. Ce qui est déjà en place dans le code

| Domaine | État | Preuve |
| --- | --- | --- |
| Rendu HTML côté serveur | Complet : titre, description, canonical, hreflang (6 langues), Open Graph, Twitter Card, JSON-LD, corps pré-rendu | `server/seo.ts` (`renderPageAsync`, `renderPage`, `renderProductPage`) |
| Sitemap | Index + fichiers par langue et par nature (pages, institutionnel, légal, blog, catalogue par tranches de 7 000) | `server/seo.ts`, routes dans `server/_core/serve.ts` |
| robots.txt | Espaces privés exclus, crawlers IA autorisés nommément (GPTBot, PerplexityBot, ClaudeBot, Google-Extended, CCBot…), `OAI-SearchBot`/`Claude-SearchBot` limités aux pages de politiques | `robotsTxt()` dans `server/seo.ts` |
| llms.txt | Présent, avec faits clés, pages, règles commerciales | route dans `server/_core/serve.ts` |
| Données structurées | `Organization`, `BreadcrumbList`, `Product` (NSN/P/N/code stock en `additionalProperty`), `CollectionPage` (catalogue), `FAQPage` (accueil), `LocalBusiness` (contact), `BlogPosting` | `server/seo.ts` |
| Fiches produit | URL canonique par code stock, 301 depuis NSN/ancien slug, 404 réel sur code inconnu, `noindex, follow` sur catalogue filtré (`?q=`, `?kategori=`, `?sayfa=`) | `permanentRedirectFor`, `isKnownPublicPath`, `serve.ts` |
| Hreflang | 6 langues + `x-default`, cohérent avec le canonical | `alternatesFor` |
| 404 | Page localisée, `noindex, follow`, liens de sortie | `renderNotFoundPage` |
| Performance | Préchargement LCP, polices non bloquantes, cache immuable sur assets hachés, code admin/portail en lazy | `client/index.html`, `serve.ts` |

Le code comprend déjà le rendu SEO et les fichiers publics listés ci-dessus.
Leur présence dans le dépôt ne prouve pas à elle seule leur configuration
correcte en production. Le contrôle public du 26 décembre 2026 confirme une
incohérence de domaine canonique décrite ci-dessous.

---

## 2. Écarts constatés

### P0 — Exploitation (hors code, à faire sur le serveur)

1. **Le site public renvoie encore des canonical en `.com.tr`** alors que le
   domaine canonique demandé est `https://semelsavunma.com`. Le contrôle HTTP
   direct du 26/12 a observé :
   - `https://semelsavunma.com/en/urunler` renvoie
     `canonical: https://semelsavunma.com.tr/en/urunler` et des `hreflang` en
     `.com.tr` ;
   - `https://semelsavunma.com/en/urunler` et la même URL sous `.com.tr`
     répondent toutes deux en 200 ; la page `.com` annonce aussi un canonical
     `.com.tr` ;
   - le comportement des sitemaps et de `/llms.txt` doit être recontrôlé après
     la correction de l’URL canonique. Le contrôle initial n’a pas établi de
     redirection `.com.tr` → `.com`.
   - Le contenu public confirme le symptôme, mais ne révèle pas à lui seul la
     valeur exacte de la variable d’environnement sur le VDS.
   - **Correctif à appliquer lors du prochain déploiement autorisé** : dans
     `/opt/semel/.env` sur le serveur, mettre
     `SITE_URL=https://semelsavunma.com`, redémarrer le conteneur, puis
     vérifier `curl -s https://semelsavunma.com/en/urunler | grep canonical`
     et `curl -s https://semelsavunma.com/sitemap.xml | head`.
2. **Resoumettre les sitemaps dans Search Console** après le correctif
   (`/sitemap-informations.xml` est le seul déclaré dans `robots.txt` ; vérifier
   aussi la couverture de `/sitemap.xml`). Procédure :
   `docs/verification-search-console-sitemap.md`.
3. **Vérifier l'indexation** : `site:semelsavunma.com` et inspection d'URL sur
   une fiche produit EN et FR après redéploiement.

### P1 — Code (fait sur la branche d’intégration, en attente de CI)

4. **`/llms-full.txt` absent (404)** : les moteurs de réponse qui suivent la
   convention `llms.txt` + `llms-full.txt` n'ont pas de version détaillée.
   → `llmsFullTxt()` et sa route dans `server/_core/serve.ts` ont été ajoutés
   en texte brut avec un cache d’une heure.
5. **Pas de `WebSite` + `SearchAction` dans le JSON-LD** : la recherche interne
   (`/urunler?q=`) n'est pas déclarée comme sitelinks searchbox.
   → Le nœud `WebSite` et `SearchAction` sont ajoutés sur l’accueil. Google a
   retiré son affichage de sitelinks searchbox ; cette donnée reste descriptive
   pour les autres consommateurs Schema.org et ne promet pas un affichage Google.
6. **Résultats de la recherche globale non crawlables** : dans
   `GlobalProductSearch.tsx`, chaque résultat ouvre la fiche par un `onClick`
   (`onOpen(code)`) et non par un `<Link href>` — un crawler ne voit aucun lien
   vers `/urun/<code>` depuis la recherche.
   → Chaque résultat propose maintenant un lien de fiche clavier accessible en
   plus de l’aperçu rapide. Les résultats restent chargés côté navigateur et ne
   garantissent pas l’indexation de chaque référence par les crawlers.
7. **Maillage interne du pré-rendu** : l'accueil ne lie aucune fiche produit
   (seul `/urunler` en lie 24). Le pré-rendu de l’accueil ajoute maintenant
   jusqu’à six liens de fiches depuis le cache catalogue partagé.

### P2 — Suivi / amélioration continue

8. **Core Web Vitals** : mesurer LCP/INP/CLS sur mobile (PageSpeed Insights) sur
   l'accueil, `/urunler` et une fiche produit ; suivre dans Search Console →
   Signaux Web essentiels.
9. **Contenu des fiches** : l’état catalogue du 26/12 recense 1 557 fiches
   actives sans photo (`docs/etat-catalogue-26-decembre-2026.md`). Le document
   `docs/audit-seo-fiches.md` contient des chiffres plus anciens et doit être
   recalculé avant d’être utilisé comme source de données.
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
| 4 | `/llms-full.txt` | P1 | Élevé (GEO) | Faible | Fait dans l’intégration, CI à confirmer |
| 5 | `WebSite` + `SearchAction` JSON-LD | P1 | Moyen | Faible | Fait dans l’intégration, CI à confirmer |
| 6 | Liens de fiche dans les résultats de recherche | P1 | Élevé | Faible | Fait dans l’intégration, indexation des résultats dynamiques non garantie |
| 7 | Liens vers fiches/familles dans le pré-rendu de l'accueil | P1 | Moyen | Moyen | Fait dans l’intégration, CI à confirmer |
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
  serveur lors d’un déploiement autorisé, resoumettre les sitemaps et vérifier
  l'indexation.
- **Données** : compléter les fiches sans photo / NSN / P/N / nom ukrainien.
- **Contenu** : E-E-A-T (page équipe/certifications, articles techniques).
- **Suivi** : Core Web Vitals et citations dans les moteurs de réponse IA.
