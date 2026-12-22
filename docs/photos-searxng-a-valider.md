# Recherche SearXNG stricte — les 398 fiches sans photo qui ont un NSN

Résultat du 22 décembre 2026, script `scripts/recherche-photos-searxng.cjs`.

## Ce que fait le script

Pour chaque fiche sans photo qui porte un NSN :
1. interroge SearXNG (`searxng.world`, sortie JSON) sur le NSN exact ;
2. ouvre les pages trouvées (hors `kkairis.com`, source déjà épuisée) ;
3. lit `og:image` / `twitter:image` ;
4. **filtre strict** : le nom du fichier image doit contenir le NSN exact
   (avec tirets ou collé), sinon la photo est écartée.

Aucune écriture en base : le script produit seulement la liste, à valider à l'œil.

## Résultat : 0 photo retenue

| Étape | Nombre |
|---|---|
| Fiches sans photo avec un NSN | 398 |
| … avec au moins un résultat hors kkairis | 299 |
| … avec des résultats kkairis seulement | 60 |
| … sans aucun résultat | 39 |

Sur 40 fiches prises dans les 299 : **16** pages fournissent une `og:image`,
**0** passent le filtre strict.

Les 16 `og:image` trouvées sont toutes des **images génériques** de site :
`nopic_image.png`, `stock.jpg`, `og-default.png`, logo, favicon.
Aucune ne porte le NSN dans son nom de fichier.

## Pourquoi le filtre strict est indispensable

Sans lui, la recherche « trouve » des photos qui n'ont rien à voir :

- `5305-00-638-8920` → `bmg-parts.com/.../5305-00-782-9489-Photoroom.jpg`
  (photo d'une **autre** pièce : le NSN du fichier est différent) ;
- `5305-00-638-8920` → `messavunma.com/.../nopic_image.png` (notre propre image
  « pas de photo ») ;
- `2590-12-146-1870` → `toysforboys4.eu/.../stock.jpg` (image d'illustration).

## Sources contrôlées en plus de SearXNG

| Source | Résultat |
|---|---|
| Sitemap kkairis (3 821 pages) | 8 photos réelles, le reste en placeholder `noImage` |
| API WordPress kkairis | aucune photo cachée |
| Sitemap defencosa.com (2 266 pages) | 1 605 NSN → image, **0 recoupement** avec nos fiches |
| aerobasegroup.com | pages NSN sans image produit |
| dodparts / nationalstocknumber.info | HTTP 403 (anti-robot) |
| teknoyaman.com.tr (sitemap 2 013 NSN) | 9 de nos fiches couvertes, **aucune photo** sur leurs pages (`og-default.png`) |
| Bing / Google / DuckDuckGo / Yandex / Startpage / Mojeek | inutilisables ou hors sujet |
| P/N seul (1 496 fiches) | un P/N n'est pas unique : résultats sans rapport |

## Conclusion

Pour les 398 fiches sans photo qui ont un NSN, **aucune source publique ne
donne une photo produit exploitable**. Les seules pistes restantes :

1. demander les photos aux fournisseurs ;
2. photographier les pièces en stock ;
3. pour les 225 fiches kkairis sans photo : la source est épuisée
   (placeholder `noImage` chez kkairis).
