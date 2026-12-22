# Audit SEO et lisible par les IA — 5394 fiches

> Ce relevé précède la reprise des 100 fiches locales. Les deux listes CSV sont des pistes de révision manuelle pour ce périmètre. Ne pas les utiliser comme import automatique. Voir [l’état du catalogue](./etat-catalogue.md).

Passé sur la base locale (`products`, fiches actives), le 2026-12-22.
Ce qui est déjà en place : rendu HTML serveur complet (titre, description, canonical,
hreflang, Open Graph, JSON-LD), sitemap par langue, `llms.txt`.

## Ce qui va bien

| Point | État |
|---|---|
| Fiches actives | 5394 |
| Code produit | 5394 / 5394 |
| Catégorie | 5394 / 5394 |
| Plateforme | 5394 / 5394 |
| Description (FR) | 5394 / 5394 |
| Photo | 3547 / 5394 |
| NSN | 3985 / 5394 |
| P/N | 3135 / 5394 |
| Attributs techniques | 1256 / 5394 |
| Références alternatives | 2528 / 5394 |

## Ce qui dessert la fiche dans les résultats

| Point | Fiches | Effet |
|---|---|---|
| Titre au-delà de 60 caractères | 1996 | Le NSN risque d’être tronqué dans les résultats |
| Nom réduit à une référence | 233 | La fiche n'a pas de nom lisible (« NSN:2463452003 ») |
| NSN recopié en tête du nom | 143 | Le titre commence par des chiffres |
| Nom mêlé de grec | 72 | Libellé illisible pour un moteur |
| Plateforme en turc dans une page étrangère | 258 | « Diğer Ürünler » sort dans les données structurées |
| Description hors gabarit | 10 | Pas de famille / plateforme / référence |
| Description sous 160 caractères | 10 | Peu de matière à citer |
| Nom anglais absent | 236 | Fiche sans version EN |
| Nom russe absent | 263 | Fiche sans version RU |
| Nom ukrainien absent | 2050 | Fiche sans version UK |
| NSN absent | 1409 | Pas de référence internationale |
| P/N absent | 2259 | Pas de référence constructeur |
| Photo absente | 1847 | Pas d'aperçu dans les résultats ni les partages |

## Ce que la fiche publie déjà pour les moteurs

- **Google / Bing** : titre, description, canonical, hreflang (6 langues), sitemap par langue.
- **IA de réponse** : JSON-LD `Product` (nom, description, sku, mpn, catégorie, image, offre),
  `BreadcrumbList`, `Organization`, propriétés NSN / P/N / code stock, plus `llms.txt`.
- **Partage** : Open Graph et Twitter Card, image du produit.

## Ordre de travail proposé

1. **Nom de fiche** : 233 fiches n'ont qu'une référence comme nom. Leur donner un
   libellé lisible (famille + plateforme) au lieu de « NSN:2463452003 ».
2. **Titre** : 1996 titres dépassent 60 caractères. Retirer le NSN du titre quand il
   fait déborder, le garder dans la description et les données structurées.
3. **Plateforme** : 258 fiches portent une plateforme en turc. La traduire par le
   lexique (`product_platforms`).
4. **Noms grecs** : 72 libellés mêlent grec et français. À trancher.
5. **Langues** : 2050 sans nom ukrainien, 263 sans russe, 236 sans anglais.
6. **Photos** : 1847 fiches sans photo (sources muettes).
