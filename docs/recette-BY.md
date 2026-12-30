# Lot BY — corrections ukrainiennes et dates (#132)

## Changements relus

- Les dates des mouvements et commandes affichent l’année.
- Les statuts de commande et d’événement passent par `AppStrings`; un statut
  sans traduction garde son code source comme valeur de repli.
- Les dates de validité d’offre, cible/réalisée et historique de délai sont
  rendues en `jj/mm/aaaa` dans le dossier client.
- Une date API sans heure reste sur son jour calendaire. Les horodatages avec
  heure sont convertis dans le fuseau local.
- Les dates des notifications et de l’activité mobile ont un format lisible
  `jj/mm/aaaa hh:mm`.

## Vérification locale

Depuis `mobile/`, le 30 décembre 2026 :

```sh
flutter test --no-pub test/client_dossiers_test.dart test/uk_locale_bl_test.dart test/client_inbox_test.dart
```

Résultat : **40 tests passés**. Le test dossier couvre maintenant la validité
d’une offre au `2027-01-15` et la chronologie `01/12/2026 → 20/12/2026`.

`dart analyze` sur les six fichiers modifiés ne rapporte plus d’erreur de
compilation. Il reste des avertissements/info préexistants dans `main.dart` et
`client/order_flow.dart` (code mort, méthode non référencée et style). Les tests
ne remplacent pas une recette sur téléphone réel.
