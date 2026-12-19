# Recette et contrôles

## Tests automatisés

`python -m unittest -v` : tests FastAPI avec DB temporaire, mécanismes IA/SMTP/recherche simulés et serveurs HTTP/SMTP/IMAP fictifs sur loopback. `node --check app/static/app.js` : validation de syntaxe de l'interface.

| Cas | Attendu |
|---|---|
| Login et jeton CSRF | Réussite avec bons identifiants, refus mutations sans CSRF |
| Isolation workspace et API key | Accès autorisé seulement au bon espace, clé révoquée refusée |
| Contact non vérifié | Création de brouillon interdite |
| CSV avec doublon | Ajout unique, aucun contact vérifié automatiquement |
| Génération mock et simulation | Brouillon, choix du contenu, planification et simulated ; pas de SMTP |
| Aperçu différent | Approbation rejetée |
| Exclusion après validation | Annulation du message |
| Campagne suspendue | File non traitée |
| Réponse STOP corrélée | Exclusion + annulation de relance |
| SMTP ambigu simulé | uncertain, pas de réessai |
| Bascule simulation -> live | Approbation simulée ne produit jamais de transmission |
| Lot IA | Création de brouillon et dédoublonnage |
| Recherche mock | Retourne sources sans créer contacts |
| Recherche récurrente | Déclenchement dans la limite de fréquence, résultats persistants et isolés |
| Conversion d’organisation | Contact non vérifié, aucun envoi |
| Relance IA automatique | Brouillon uniquement après réponse absente et synchronisation |
| Désactivation de compte / mot de passe | Sessions et validations planifiées révoquées |
| Reprise après interruption | Générations reprises, envoi en cours déclaré incertain |
| Migration v0.1 | Schéma mis à niveau et données conservées |
| HTTP, SMTP / IMAP TLS loopback | Protocole testé localement, réception STOP, aucune diffusion Internet |
| Limite HTTP / préflight | Requête excessive rejetée et aucun accès réseau en préflight standard |

## Recette manuelle préproduction

- Démarrer web + worker sur Ubuntu et vérifier /health ; redémarrage conservant la DB.
- Créer CML et Leopardo, ajouter un rédacteur et un lecteur, vérifier navigation et droits.
- Définir identité de chaque produit, importer un CSV de contacts **fictifs**, vérifier un contact.
- Créer campagne, brouillon manuel puis IA, modifier, comparer l'aperçu, planifier.
- Vérifier journal, annulation, suspension et simulation.
- Tester les résultats SearXNG, latence et respect des limites.
- Sur un SMTP de test, valider TLS/identité, limites, comportement erreur, délais IMAP, envoi et STOP. Tester réponse non corrélée; vérifier traitement manuel.
- Tester restauration après sauvegarde et redémarrages, erreurs réseau, protection du port Ollama et proxy TLS.
- Procéder à un audit sécurité et données personnelles avant ouverture à Internet et avant prospects réels.

Aucun test d'envoi réel ni déploiement externe ne fait partie des tests automatisés.

## Recette supplémentaire v0.3

| Contrôle | Critère |
|---|---|
| Validation par lot | Maximum 10, chaque contenu et destinataire exact, toute erreur annule le lot |
| Refus SMTP | Tentative comptée, état rejected, aucun renvoi automatique |
| DSN | Corrélation identifiant + adresse + espace, doublons ignorés, rebonds définitifs exclus, retards suspendus |
| Statistiques | Simulations séparées, comptage contacts distincts et réponses qualifiées |
| MFA | Inscription, code à usage unique, récupération, désactivation, révocation des sessions |
| Rétention | Aperçu sans modification, traitement volontaire d'un seul espace, exclusions conservées |
| Migration v2 → v3 | Données existantes conservées, migration répétable |

En préproduction, vérifier en plus les écrans compte/MFA, affichage des codes de récupération, déconnexion après confirmation, validation groupée, tableau de bord et notifications DSN du fournisseur réel. Ne transmettre qu'aux destinataires de démonstration autorisés jusqu'à la validation.

## Critères supplémentaires v0.4
- Créer une clé read et vérifier refus des écritures ; générer une clé prepare à échéance et tester sa révocation. Tester expiration et test d'opération asynchrone interrompue par révocation.
- Suspendre un espace ayant des messages planifiés, vérifier le retour des messages à l'état brouillon. Reprendre sans envoi spontané. Changer la signature et vérifier la nouvelle validation.
- Changer de compte IMAP sur une copie, même UIDVALIDITY : le curseur doit repartir du début. Un compte partagé entre deux espaces live doit être bloqué avant accès réseau.
- Vérifier la limite de file, l'état /health et la dernière note par message. Tester la sauvegarde privée sans écrasement ; restaurer sur instance séparée.
- Vérifier les écrans Paramètres et Intégrations dans un vrai navigateur, puis critères et seuils proposés dans CAHIER_DES_CHARGES_PRODUCTION.md.

## Banc de recette HTTP et évaluation du modèle
Exécuter scripts/recette_locale.py pour tester un serveur et un worker indépendants avec données fictives, puis scripts/recette_ia_locale.py sur un Ollama local réel. Conserver les résultats et le statut go/no-go. Voir RECETTE_PREPRODUCTION_EXECUTEE.md et PASSATION_DEVOPS_RECETTE.md.
