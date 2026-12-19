# Bilan de validation v0.4.0 — 16 décembre 2026

**48 tests automatisés réussis**, contre 36 en v0.3.0. Tests exécutés dans des bases temporaires, sans transmission Internet.

| Contrôle | Résultat |
|---|---|
| Suite de v0.3, dont HTTP, SMTP/TLS et IMAP/TLS fictifs en boucle locale | 36 tests réussis |
| Portée, expiration et révocation de clé pendant une génération | 2 nouveaux tests réussis |
| Suspension de l'espace, revalidation, changement d'identité et contrôle worker après claim | 3 nouveaux tests réussis |
| Dernière note par message, plafond de file et santé du schéma | 3 nouveaux tests réussis |
| Migration v3 → v4, historique des clés et ancien curseur | 1 nouveau test réussi |
| Changement de boîte IMAP, blocage des comptes partagés, sauvegarde privée et non écrasée | 3 nouveaux tests réussis |
| Python, JavaScript, YAML Compose/CI, Bash | Syntaxe vérifiée |

La migration conserve les clés existantes en scope prepare sans expiration, et invalide l'ancien curseur IMAP jusqu'à réanalyse de la boîte. Les tests historiques de protocole utilisent uniquement des services fictifs, des adresses de test et des bases temporaires.

## Limites et décisions

- La v0.4 est une version de préproduction renforcée ; revue interne ciblée, pas une certification ni un audit de pénétration.
- Aucun envoi réel, aucune installation externe, aucune modification GitHub, SEMEL ou Verinox.
- Docker absent dans l'environnement de développement ; binaire Chromium absent malgré la commande référencée. UI vérifiée syntaxiquement, pas de rendu visuel ni de test navigateur complet.
- Les vrais modèles et moteurs de recherche, le TLS fournisseur, la configuration des boîtes, la charge réelle, les procédures de restauration, le proxy et le SSO/onglets natifs restent à valider dans l'environnement cible.
- Les nouveaux objectifs de service et de performance du cahier des charges de production sont proposés, non mesurés. Les limites de sécurité et de débit, le mode simulation, la validation humaine et le caractère organisationnel de la recherche demeurent.
- Le module est conditionné pour copie indépendante à la racine de SEMEL, sans dépôt Git imbriqué ni workflow automatique parent. Le chemin réel, la branche et la politique du dépôt n'ont pas été vérifiés.

## Complément de recette locale — 16 décembre 2026

51 tests automatisés (3 nouveaux tests du banc d'IA) et 23 contrôles de recette HTTP réussis dans chacune de deux exécutions, dont une limitée à deux CPU. Benchmark : 150 lectures, 5 sessions, 500 contacts fictifs ; p95 126,4 ms et 79,7 ms respectivement. Sauvegarde/restauration locale validée. Banc IA 30/30 appels fictifs ; vrai Ollama non testé, revue humaine à effectuer. Le code applicatif reste v0.4.0. Voir RECETTE_PREPRODUCTION_EXECUTEE.md et PASSATION_DEVOPS_RECETTE.md.
