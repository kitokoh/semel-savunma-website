# Recherche Bing du 24 décembre — 1 581 fiches sans image

Quatrième passage Bing sur les fiches actives sans photo, après le rafraîchissement
du 24 décembre (migration 0099 appliquée, 0 doublon NSN).

## Ce qui a été fait

- Lot : **1 581 fiches actives sans image** (1 579 dans le relevé précédent + 2
  ajoutées par les migrations 0094/0095), dont **400 avec NSN** et **1 279 avec P/N**.
- Requêtes Bing Images : `"NSN"` puis `"P/N"` exacts (2 P/N par fiche au maximum),
  UA Chrome 131, pause 0,8 s entre requêtes.
- Filtre appliqué : la référence (chiffres/lettres normalisés) doit apparaître
  dans l'URL de l'image, son titre ou l'URL de la page source ; les logos,
  placeholders et visuels génériques sont écartés.
- Sortie : `.abacusai-bot/bing-1579.json` (1 581 entrées), aucune écriture en base.

## Résultat

**0 image retenue sur 1 581 fiches interrogées.** Aucun candidat n'a passé le
filtre — pas même un faux positif (contrairement au passage précédent qui avait
produit « basket » ou des étiquettes).

## Ce que ça veut dire

La recherche web est **épuisée** pour ces références : elles ne sont pas
indexées par Bing, ou l'image est bloquée (403), ou les marchands n'exposent pas
la référence dans l'URL. C'est le quatrième passage sans résultat.

## Suite

- **Demande fournisseurs** : `docs/demande-photos-fournisseurs-1579.md`
  (mail FR / EN / TR, 23 extraits par plateforme, suivi prêt).
- Les 61 fiches **sans aucune référence** (ni NSN ni P/N) ne peuvent pas être
  cherchées : elles demandent une identification par le fournisseur.
- Le compteur reste à **1 579 fiches sans image** (1 581 au moment du lot, dont
  2 fiches retirées depuis).
