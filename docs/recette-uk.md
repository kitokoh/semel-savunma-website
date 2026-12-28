# Recette de la locale ukrainienne (#132)

## Automatisé (exécuté ici)

- `node scripts/check-uk.mjs` : 1 098 clés uk présentes, aucune valeur vide,
  aucun caractère turc hors noms propres/adresse, interpolation `{x}` identique
  à la référence turque, formats `uk-UA` (date, montant, nombre), persistance
  `localStorage` et balise `uk-UA` présentes.
- `node scripts/check-i18n.mjs` : 6 langues complètes, aucune clé manquante.
- Correction : `cms.groupEditing` en uk n'avait pas la variable `{lang}`.

## Couverture des quatre interfaces

Les quatre interfaces (site public, administration, portail client et Stock)
partagent les dictionnaires `client/src/i18n/dictionary.ts` et `uk.ts`.
`node scripts/check-uk.mjs` contrôle donc les mêmes clés pour toutes les
routes ; la recette manuelle ci-dessous couvre les écrans étroits.

## Manuel (à faire sur appareil / navigateur)

- Parcours #79 (Stock) et #82 (Client) en ukrainien sur écran étroit.
- Vérifier dates, montants, erreurs et persistance de langue après rechargement.
- Joindre des captures anonymisées au ticket.
