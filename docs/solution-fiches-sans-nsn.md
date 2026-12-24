# Photos manquantes — solution pour les fiches sans NSN

Relevé du 24 décembre 2026 (base locale, fiches actives sans photo) :

| Point | Nombre |
|---|---|
| Fiches actives sans photo | 1 726 |
| … avec un NSN | 397 |
| … sans NSN | 1 329 |
| … sans NSN avec au moins un P/N | 1 268 |
| … sans NSN avec un P/N numérique de 6 chiffres ou plus | 1 173 |
| … sans NSN sans aucun P/N | 61 |
| … sans NSN avec un P/N de type `MS-…` | 29 |

## Pourquoi la recherche directe par P/N ne suffit pas

Un P/N seul n'identifie pas une pièce de façon unique : le même numéro peut
servir sur plusieurs NSN (exemple `12342645` → 3 NSN différents sur
nsnlookup : 2530-01-422-9390, 3040-01-358-2102, 2530-01-188-3684). Les
moteurs d'images (Bing, DuckDuckGo) donnent surtout des pièces sans rapport,
des schémas ou des images de concurrents ; DuckDuckGo bloque après quelques
requêtes (HTTP 403).

## Solution en 3 étapes

1. **Retrouver le NSN à partir du P/N chez les concurrents.**
   - `nsnlookup.com` : `GET https://www.nsnlookup.com/search/national-stock-number-nsn?q=<P/N>`
     renvoie les NSN candidats avec leur photo
     (`https://www.nsnlookup.com/images/nsn/...webp`). Exemple `12338300` →
     4710-01-185-9665 et 4710-12-338-3003.
   - `wbparts.com` : `GET https://www.wbparts.com/search.cfm?q=<P/N>` renvoie
     une page `/rfq/<NSN>.html` ou une liste de NSN. Chaque page porte la
     légende `PN: … NSN: …` imprimée sur la photo.
   - `hummerpartsguy.com` : le sitemap public contient 19 225 fiches dont les
     URL portent le P/N (`…-PN-12339846-OEM_p_411.html`) et la page donne le
     NSN et la photo.
2. **Lever l'ambiguïté avant d'accepter.**
   - Ouvrir la page NSN candidate et vérifier que le P/N de la fiche y figure
     (tableau « Part Numbers » de nsnlookup, légende de la photo WBParts).
   - Croiser la désignation (nom TR/EN de la fiche) et la plateforme avec le
     titre de la page NSN. Si plusieurs NSN restent possibles, écarter la
     fiche.
   - Comme pour les fiches à NSN : rejeter tout autre NSN visible, les
     schémas, logos et photos d'une autre pièce.
3. **Publier.**
   - La photo retenue passe par `scripts/python/visuel_upload.py` (carré
     760 px, fond commun, filigrane Semel), puis est enregistrée sous
     `/images/products/verifie-nsn-<NSN>.jpg` (ou `verifie-code-<code>.jpg`).
   - Un `UPDATE` conditionnel par code exact avec `image_key` vide, dans une
     migration `DATA-SAFETY-REVIEWED` avec sauvegarde `pg_dump`.

## Déjà fait le 24 décembre 2026

- 16 photos Bing/WBParts (migration 0090) et 10 photos WBParts (migration
  0092) : 26 fiches gagnent une photo réelle, vérifiée à l'œil.
- WBParts RFQ : les 235 fiches sans photo à NSN ont été passées en revue (11
  pages avec photo, 10 retenues).
- 39 photos kkairis déjà présentes dans le dépôt rattachées par la migration
  0090 (rapprochement NSN/P/N exact).
- Le sitemap de modelautomotiveparts.com (124 752 produits) donne 3
  correspondances P/N, dont le relais `0035452705` publié.
- Le sitemap de hummerpartsguy.com (19 225 produits) donne 2 correspondances
  P/N exploitables.

## Limites techniques à connaître

- WBParts limite le débit (~2-3 s entre requêtes ; HTTP 429 sinon). Son API de
  recherche accepte `/search.cfm?q=<P/N>` ; les images bloquent le hotlink
  direct : passer par `https://images.weserv.nl/?url=…&w=900&output=jpg`.
- nsnlookup répond sans blocage particulier ; garder ~1 s entre requêtes.
- Les photos viennent de sites publics de concurrents : les droits d'usage
  restent à confirmer avant diffusion commerciale.
- Pour les 61 fiches sans NSN ni P/N, il n'y a pas de recherche automatique
  possible : demande fournisseur ou photo maison.

## Mesure sur échantillon (24 décembre 2026)

30 fiches sans NSN prises au hasard parmi les 1 173 qui ont un P/N numérique
(1er P/N interrogé sur nsnlookup) : 16 donnent au moins un NSN candidat,
5 donnent un seul NSN candidat (sans ambiguïté), 3 ont une photo dans les
résultats. Le rendement exploitable est donc d'environ 5 fiches sur 30 avant
contrôle visuel, principalement quand le P/N n'a qu'un seul NSN.
