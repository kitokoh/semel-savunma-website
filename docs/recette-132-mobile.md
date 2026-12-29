# Ukrainien mobile à 360 × 740 (#132)

## Résultats de la revue

Les six tests Flutter de `mobile/test/uk_mobile_recipe_test.dart` passent
avec une API fictive. Les assertions exigent désormais l'absence d'exception
de mise en page, y compris sur l'accueil client et après changement de langue.

| Écran | Vérification |
|---|---|
| Connexion | Passer du français à l’ukrainien et retrouver la langue après reconstruction de l'application. |
| Stock | Ouvrir les soldes et lire le message de stock vide. |
| Stock indisponible | Lire l'erreur de chargement simulée. |
| Accès magasin refusé | Lire le message et l'action de nouvelle tentative. |
| Client | Ouvrir une commande et retrouver son statut et sa date. |
| Client hors ligne | Lire l'erreur de chargement des commandes. |

Sur la page de connexion, la mention de marque peut revenir à la ligne.
L'en-tête du portail client conserve la place des actions. Lorsque la place
disponible est insuffisante, le titre peut prendre deux lignes et le symbole
décoratif est masqué.

## Reproduction

Dans `mobile`, exécuter `flutter test --no-pub test/uk_mobile_recipe_test.dart`
après installation des dépendances du projet. Les montants et dates sont
des exemples fictifs. Les assertions sur la date ne valident pas à elles
seules le format monétaire de toutes les langues.

## Vérification complémentaire

Sur appareil, vérifier les deux applications avec une grande police,
la persistance après arrêt complet, les formats de dates et de devises,
le clavier et les longs libellés. Ce contrôle reste distinct du test
automatisé et du contrôle des fiches produits du site.
