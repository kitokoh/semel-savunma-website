# Lot BQ — recherche dans les dossiers client (#179)

La page des dossiers client accepte maintenant `?q=` et recherche dans la
référence, le code produit et le nom de produit. Le filtrage reste combiné au
filtre de type et distingue la liste vide d’une recherche sans résultat.

## Vérification

Depuis la racine du dépôt, le 30 décembre 2026 :

```sh
npm test -- --run client/src/pages/client/ClientDossiers.bq.test.tsx
```

Résultat : **16 tests passés**. Les tests couvrent les six langues de
l’interface, la recherche, les statuts offre/commande, l’absence de résultat,
l’erreur/reprise et les liens de dossier.

Limite : ce lot utilise un rendu statique Vitest, pas un vrai navigateur mobile.
La navigation clavier et le rendu RTL doivent encore être vérifiés dans une
recette navigateur/appareil avant de fermer l’issue #179.
