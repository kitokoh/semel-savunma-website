# Ukrainien mobile à 360 × 740 (#132)

## Résultats de la revue

Les tests Flutter de `mobile/test/uk_mobile_recipe_test.dart` passent
avec une API fictive. Les assertions exigent désormais l'absence d'exception
de mise en page, y compris sur l'accueil client et après changement de langue.

| Écran | Vérification |
|---|---|
| Connexion | Passer du français à l’ukrainien et retrouver la langue après reconstruction de l'application. |
| Stock | Ouvrir les soldes et lire le message de stock vide. |
| Stock indisponible | Lire l'erreur de chargement simulée. |
| Accès magasin refusé | Lire le message et l'action de nouvelle tentative. |
| Client | Ouvrir une commande et retrouver son statut et sa date. |
| Démarrage de la version Client | Accéder au portail sans autorisation magasin, sans requête de stock. |
| Client hors ligne | Lire l'erreur de chargement des commandes. |

Sur la page de connexion, la mention de marque peut revenir à la ligne.
L'en-tête du portail client conserve la place des actions. Lorsque la place
disponible est insuffisante, le titre peut prendre deux lignes et le symbole
décoratif est masqué.

## Reproduction

Dans `mobile`, après installation des dépendances, exécuter les deux variantes.
Les trois cas communs sont joués deux fois. Les trois scénarios propres au
magasin ne sont exécutés que dans Stock et celui du démarrage client dans Client.

```sh
flutter test --no-pub --flavor stock test/uk_mobile_recipe_test.dart
flutter test --no-pub --flavor client test/uk_mobile_recipe_test.dart
```

Les montants et dates sont
des exemples fictifs. Les assertions sur la date ne valident pas à elles
seules le format monétaire de toutes les langues.

## Vérification complémentaire

Sur appareil, vérifier les deux applications avec une grande police,
la persistance après arrêt complet, les formats de dates et de devises,
le clavier et les longs libellés. Ce contrôle reste distinct du test
automatisé et du contrôle des fiches produits du site.
