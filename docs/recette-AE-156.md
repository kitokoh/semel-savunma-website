# Recette AE-156 — référencement naturel des fiches produit

Lot AE · #156 · P1 · branche `qa/30-ae-seo-produit` (base `1ae16474`).

Les contrôles portent sur le HTML que le serveur produit pour une fiche
(`renderProductPage`, atteint par `renderPageAsync`) : c'est ce que lisent
Google, Bing et les moteurs de réponse sans exécuter React. Les produits
utilisés sont **fictifs** (`AE156-…`), la base est remplacée par un double de
test : aucun catalogue réel, aucune écriture, aucun secret.

## Ce qui a été livré

| Fichier | Rôle |
|---|---|
| `server/seo-fiche-produit.test.ts` | 78 cas dédiés, sur produits fictifs, dans les six langues |
| `server/seo.ts` | corrections limitées au module SEO produit (voir ci-dessous) |
| `docs/recette-AE-156.md` | cette fiche |

Aucune donnée du catalogue, aucun schéma, aucun autre module n'est modifié.

### Corrections du module SEO produit (`server/seo.ts`)

1. **Visuel de famille** — un `imageKey` de la forme
   `/images/products/categorie-<famille>.jpg` est une illustration générique,
   comme `/images/components.jpg`. Elle n'est plus publiée comme photo de la
   pièce : pas d'`og:image:alt`, pas d'`image` dans le balisage `Product`, pas
   d'`<img alt="<nom>">`, repli sur `/images/components.jpg` pour l'aperçu.
2. **Titre d'un nom d'un seul mot** — un nom sans espace plus long que la place
   restante (référence constructeur, nom collé) produisait un titre réduit à
   « — NSN … | Semel Savunma » : le nom disparaissait. Le titre est maintenant
   tronqué proprement et garde le nom, le NSN et la marque, borné à 60 caractères.
3. **P/N déjà préfixé** — une valeur `partNumber` stockée « P/N 12713754 »
   sortait « P/N P/N 12713754 » dans la description et la liste. Le préfixe
   n'est plus répété (valeur brute conservée dans `mpn` et `additionalProperty`).
4. **Rameau de la fiche hors de /urunler** — le libellé de rameau (slugs
   `categorySlugs`) n'était résolu que si `/urunler` ou l'accueil avait déjà
   rempli le cache du catalogue ; sinon la catégorie JSON-LD et la description
   retombaient sur la famille technique. Une fiche rendue directement charge
   désormais les rameaux (`loadCategories`, une requête, même cache).
5. **Éviction du cache de résolution** — au plafond de 500 codes, le cache était
   vidé en entier, oubliant la fiche que le rendu venait de résoudre (re-résolue
   à chaque fiche rendue ensuite). Seule l'entrée la plus ancienne est évincée.
6. `invalidateSitemapCache()` vide aussi le cache du catalogue et du lexique,
   ce qui rend les tests déterministes.

## Vérifications

| # | Contrôle | Attendu | Résultat |
|---|---|---|---|
| 1 | Canonical `.com`, six langues | une seule `<link rel="canonical">`, `https://semelsavunma.com/<langue>/urun/<code stock>`, `og:url` identique, aucun `semelsavunma.com.tr/` | conforme |
| 2 | Fiche atteinte par code, NSN, P/N, slug hérité, barre finale | canonical et alternates toujours sur le code stock | conforme |
| 3 | Sans code stock | canonical sur le code catalogue | conforme |
| 4 | Ancienne adresse / NSN | 301 vers `/<langue>/urun/<code stock>` ; URL déjà canonique → pas de redirection | conforme |
| 5 | Sitemap de langue | `<loc>` = canonical `.com` de la fiche, une seule fois | conforme |
| 6 | Alternances hreflang | six langues + `x-default` → `/tr`, réciproques, identiques depuis chaque langue, 7 balises | conforme |
| 7 | Alternates depuis une adresse NSN | pointent sur le code stock, `<html lang="ar" dir="rtl">` | conforme |
| 8 | Nom par langue | `h1`, `Product.name`, description et `og:locale` dans la langue demandée (fr, tr, en, ar, ru, uk) | conforme |
| 9 | Langue absente | repli anglais puis turc ; la page reste dans sa langue ; spec absente → spec turque puis anglaise | conforme |
| 10 | Toutes les langues vides | `h1` et `Product.name` = « NSN … » | conforme |
| 11 | Plateforme turque du lexique | traduite (« Autres produits ») dans une page française | conforme |
| 12 | Caractères spéciaux (`' " < > & Ø — %`) | échappés une seule fois dans `h1`, `alt`, `og:*`, `description` ; aucun `&amp;amp;` ; JSON-LD valide, nom exact restitué | conforme |
| 13 | P/N préfixé « P/N » | « P/N 10922694 » une seule fois, `mpn` brut | conforme |
| 14 | Code stock `STK 156/É#2` | encodé (`STK%20156%2F%C3%89%232`) dans canonical, alternates, `og:url`, `Product.url` ; valeur brute en `sku`/`additionalProperty` | conforme |
| 15 | Segment mal encodé (`%E0%A4%A`) | pas d'exception, rendu de la fiche | conforme |
| 16 | Titre ≤ 60 | nom long coupé au mot entier, NSN et marque entiers | conforme |
| 17 | Titre, nom d'un seul mot trop long | nom tronqué, pas supprimé (correction 2) | conforme |
| 18 | Titre sans NSN | « Nom \| Semel Savunma » | conforme |
| 19 | Titre, NSN anomalement long | ≤ 60 caractères, début du NSN conservé | conforme |
| 20 | Shell | `<title>app</title>` retiré, un seul `<title>` | conforme |
| 21 | Description | ordre nom · spec · rameau · plateforme · NSN/P/N · « Semel Savunma, Konya » ; identique en `og:`/`twitter:`/JSON-LD ; ≤ 161 caractères | conforme |
| 22 | Description sans spec | pas de répétition du nom | conforme |
| 23 | Description sans NSN ni P/N | référence = code catalogue | conforme |
| 24 | Rameau `categorySlugs` | nom du rameau dans la langue, fiche servie hors de `/urunler` comprise (correction 4) | conforme |
| 25 | Description très longue | coupée à la longueur utile, sur un mot, « … » final | conforme |
| 26 | JSON-LD | `Organization` + `BreadcrumbList` + `Product` ; `@id`, `name`, `sku`, `mpn`, `category`, `image`, `url`, `brand`, `manufacturer`, `additionalProperty` | conforme |
| 27 | Sans NSN ni P/N | pas de `mpn`, pas de propriété vide | conforme |
| 28 | Fil d'Ariane | visible et structuré disent la même chose | conforme |
| 29 | Attributs et références alternatives | pré-rendus, libellé turc traduit (« Groupe d'approvisionnement (FSG) ») | conforme |
| 30 | Photo publique statique | `og:image`, `og:image:type`, `og:image:alt`, `twitter:image`, `Product.image`, `<img>` ; une seule `og:image`, pas de logo concurrent | conforme |
| 31 | Photo médiathèque `/media/<uuid>` | `og:image` = `/media/share-<uuid>.jpg` 900×900, `twitter:image` idem, `Product.image` = image d'origine | conforme |
| 32 | Chemins refusés (média de commande, uuid invalide, fichier de commande, `..`, requête, vidéo, `javascript:`) | repli `/images/components.jpg`, aucune fuite du chemin privé | conforme |
| 33 | Sans photo (`null`, vide, espaces) | `og:image`/`twitter:image` = `/images/components.jpg`, pas d'`og:image:alt`, pas de `image` dans `Product`, pas d'`<img>` ; canonical, hreflang, `h1`, description intacts | conforme |
| 34 | `/images/components.jpg` explicite | pas une photo de la pièce | conforme |
| 35 | Visuel de famille `categorie-<famille>.jpg` | pas une photo de la pièce (correction 1) | conforme |
| 36 | Prix `publicVisible` attaché à la fiche | ni `offers`, ni `price`, ni `priceCurrency`, ni `publicPrice`, ni montant/devise, ni `availability`, ni `minOrderQty` dans le HTML et le JSON-LD, six langues | conforme |
| 37 | Fiche à prix privé vs sans prix | `Product` identique | conforme |
| 38 | Cache de résolution | code inconnu puis code stock : bonne fiche ; au-delà de 500 codes, fiche résolue une seule fois puis relue du cache ; deux fiches successives non mélangées ; code inconnu → shell intact | conforme |
| 39 | TypeScript | `tsc --noEmit` sans erreur | conforme |

## Rejouer

Depuis `D:\Codex-Semel\30-ae-seo-produit`, sans réinstallation ni Docker, un
seul processus (`fileParallelism: false` dans `vitest.config.ts`) :

```sh
node node_modules/vitest/vitest.mjs run server/seo-fiche-produit.test.ts
node node_modules/vitest/vitest.mjs run server/seo.test.ts server/seo-fiche-produit.test.ts server/_core/serve.test.ts
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
```

Résultats observés le 31 décembre 2026 (heure locale Europe/Istanbul) :

| Suite | Résultat |
|---|---|
| `server/seo-fiche-produit.test.ts` | 78 réussis sur 78 |
| `server/seo.test.ts` | 83 réussis sur 83 |
| `server/_core/serve.test.ts` | 22 réussis sur 22 |
| Ensemble | 183 réussis sur 183 |
| `tsc --noEmit` | aucune erreur |

`server/catalogue-photos.test.ts` échoue à 2 cas (photos fournisseur
`kkairis-nsn-*` absentes de `client/public/images/products`, non suivies dans
cette copie partielle) : même échec sans les corrections, hors périmètre.

## Points non démontrés

- **Rendu réel sur le catalogue** : aucune fiche réelle n'a été rendue ; les
  lignes sont fictives et la base est simulée. Les compteurs de l'audit du
  29 décembre 2026 (titres > 60, descriptions < 160, champs image vides) ne sont
  pas re-mesurés ici.
- **Validation par les outils** : pas de test avec le « Test des résultats
  enrichis » de Google, l'Inspecteur d'URL, ni de partage réel sur WhatsApp,
  X, Facebook ou Telegram (métadonnées seules).
- **Rendu client** : seule la sortie serveur est testée ; l'hydratation React
  de la fiche et le rendu navigateur (hors processus unique, sans navigateur
  ici) ne le sont pas.
- **Serveur HTTP complet** : la route `GET /<langue>/urun/…` de `serve.ts`
  (statut 200/404, 301, en-têtes) n'est exercée que par `serve.test.ts` sur des
  chemins génériques, pas sur une fiche produit fictive de bout en bout.
- **Photo de partage** : la conversion `/media/share-<uuid>.jpg` (script Python
  `scripts/python/share_preview.py`) n'est pas exécutée ; seul le HTML qui la
  référence est vérifié.
- **Cache en production** : la correction 5 est vérifiée par le double de
  `getProductByCode` ; le comportement sous charge réelle (plusieurs instances,
  TTL) n'est pas mesuré.
- **Prix** : le test prouve qu'un `publicPrice` attaché n'est pas publié ; il ne
  prouve pas qu'un prix privé (`publicVisible = false`) ne peut pas arriver par
  un autre chemin que `getProductByCode` (déjà filtré côté `db.ts`).
