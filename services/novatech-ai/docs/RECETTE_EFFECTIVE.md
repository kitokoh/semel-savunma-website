# Recette effective (issue #196)

La v0.3 a livré la console, le contrat et le banc d'essai. Une CI verte de logique ne signifie pas qu'un vrai modèle, un navigateur ou une restauration ont été validés.

Le workflow `Novatech AI - recette civile effective` exécute trois preuves sur deux runners GitHub standard jetables :

- Chromium, avec le client HTTP local réel et un résultat de modèle simulé : soumission, revue indépendante, séparation des entreprises, révocation, affichage arabe et absence de persistance du jeton.
- PostgreSQL 16 : création de deux bases au nom généré et strictement réservé à la recette, `pg_dump` au format custom, restauration dans l'autre base, lecture des clés et historique et isolation. Aucun accès à une base ni à un secret de production.
- Ollama/Qwen3:4b : téléchargement du modèle local, journalisation de la version et des digests, neuf fixtures fictives, latence limite 120 secondes, contrôle de mémoire avant/après. Rapport dans les logs; la qualité des six langues reste à vérifier manuellement.

Le workflow ne s'active automatiquement que sur la branche dédiée. Après intégration, le déclenchement manuel est disponible; il ne lance pas le benchmark sur chaque push vers main. Aucune API externe, aucun déploiement Render/VDS ni couplage au site.

La recette n'est attestée que lorsque les jobs sont verts et que les vérifications humaines sont documentées. La consommation mesurée sur ce runner n'est pas un résultat de capacité du VDS. Ne pas mettre en production sur 4 Go sans qualification indépendante.

## Première exécution (26 décembre 2026)

Les tests Chromium et la restauration PostgreSQL ont réussi. Le premier modèle Qwen3:4b a rendu 9/9 réponses structurées; médiane 14,569 s, plage 12,878–38,425 s. La lecture des résultats a révélé des copies du texte anglais pour les traductions fr/tr/ru et des défauts en ukrainien. La qualité n'est donc pas validée.

La recette exige désormais `--require-language-screen` : le contrôle détecte les copies évidentes de l'original anglais, le script inadapté pour arabe/russe/ukrainien et la perte des nombres de la fixture. Ce contrôle ne certifie ni la grammaire ni la fidélité et doit être suivi d'une lecture des six langues. Les instructions du modèle précisent deux fois la langue cible et évitent les avertissements superflus sur des documents fictifs autorisés.
