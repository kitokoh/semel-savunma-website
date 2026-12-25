# Novatech AI v0.2 – recette civile isolée

## Avant toute installation
- Le VDS de production n'est pas un environnement de développement. Ne pas déployer avec 4 Go RAM. Mesurer un hôte test disposant de 12–16 Go au départ; chiffres indicatifs, aucun achat automatique.
- Utiliser une instance de test séparée, uniquement des documents fictifs et des secrets dédiés. Render peut servir aux tests HTTP avec une base de test, sans prétendre héberger le modèle si ses ressources sont insuffisantes. Le moteur et le VDS restent indépendants du site.
- Vérifier disque, mémoire hôte et conteneurs, port local 8091 libre, horloge, quotas et accès au réseau privé. Épingler l'image Ollama à un digest validé avant production.
- Conserver le réseau privé et ne jamais publier PostgreSQL ni Ollama. Accès console via tunnel privé ou proxy HTTPS authentifié, revu avant production.

## Recette
1. Configurer un .env de test non versionné. Lancer depuis ce dossier et télécharger le modèle local.
2. Vérifier /health et /ready, lancer les tests, provisionner deux tenants fictifs; prouver que l'un ne peut pas lire l'autre.
3. Arrêter le worker de test avant le benchmark pour éviter deux générations simultanées. Exécuter dans le conteneur worker via compose run --rm --no-deps worker python -m novatech_ai benchmark --max-seconds 120. Contrôler manuellement chaque langue, chiffres/dates, refus hors périmètre et fidélité. Le rapport ne remplace pas le contrôle linguistique; les mesures de mémoire avant/après ne sont pas un pic RSS.
4. Contrôler les limites CPU/RAM avec docker stats pendant cette recette. Redémarrer uniquement le worker de test. Vérifier la reprise, l'approbation par reviewer et le refus opérateur.
5. Vérifier la restauration et un retour arrière avant tout VDS de production.

## Console et permissions
Ouvrir http://127.0.0.1:8091/console/ via accès privé. La console est en français; les sorties supportent six langues. Utiliser une clé attribuée à une personne/rôle, jamais la clé propriétaire dans une page intégrée au site. La clé saisie reste en mémoire; la console n'est pas une authentification SSO et ne remplace pas le contrôle d'accès réseau.

| Rôle | Lecture | Création | Décision |
| --- | --- | --- | --- |
| owner (ancienne clé service) | oui | oui | toutes |
| operator | oui | oui | annulation |
| reviewer | oui | non | validation/rejet/annulation |
| reader | oui | non | non |

Via le CLI dans le conteneur API, utiliser key-add TENANT_ID NOM operator (ou reviewer, reader), key-list TENANT_ID, key-rotate TENANT_ID KEY_ID, key-revoke TENANT_ID KEY_ID, owner-rotate TENANT_ID. Les clés sont affichées uniquement à la création/rotation; gérer les secrets hors logs. Une requête déjà authentifiée peut terminer pendant une révocation. L'audit identifie la clé pour les actions; le service ne contient pas de SSO.

## Sauvegarde/restauration/rétention
Arrêter les écritures du service isolé pendant une sauvegarde de recette. Sauvegarder PostgreSQL avec pg_dump au format custom (docker compose exec -T db pg_dump -U novatech -Fc novatech > backup.dump; shell Linux). Chiffrer et conserver hors dépôt; protéger également les fichiers de configuration. Restaurer avec pg_restore dans une nouvelle base jetable, jamais sur la base active. Contrôler utilisateurs, tâches, événements et permissions.
La commande retention TENANT_ID --days 90 liste le nombre de tâches terminales éligibles. Ajouter --apply uniquement après sauvegarde et validation; elle supprime définitivement les tâches terminales et événements anciens. Les tâches en attente ou en revue ne sont jamais purgées; les sauvegardes doivent suivre la même politique. Les anciennes clés d'idempotence cessent d'être connues après purge.

## Retour arrière
Conserver l'image précédente et la sauvegarde restaurable. Ne pas supprimer les volumes. Arrêter seulement cette pile isolée, restaurer une copie vérifiée si nécessaire et relancer la version précédente. La migration des clés crée une table supplémentaire et ne modifie pas les lignes de tâches existantes. En cas de doute, ne pas fusionner/déployer.

## Intégration civile
Le backend civil peut utiliser DocumentClient avec une clé opérateur et un endpoint loopback privé; la clé reste dans le serveur. Exemple fictif:
```python
import os
from novatech_ai.client import DocumentClient
client = DocumentClient("http://127.0.0.1:8091", os.environ["NOVATECH_OPERATOR_TOKEN"])
job = client.submit("summarize", "fr", "La bibliothèque ferme à 18h.", "library-demo-001")
print(client.get(job["id"])["status"])
```
Un validateur indépendant utilise la console. Les résultats ne sont jamais envoyés automatiquement. Tester avec Leopardo ou une autre application civile dans un environnement dédié; aucun couplage aux modules existants n'est livré.

## Fournisseurs externes
Le worker utilise Ollama uniquement. Le contrat ExternalDocumentAdapter permet un essai explicite avec un transport fourni et uniquement les fixtures fictives du benchmark. Aucun fournisseur commercial, secret, requête distante, basculement ou coût automatique n'est activé. Une intégration réelle nécessite la sélection du fournisseur, validation de son contrat, confidentialité, budget et authentification; elle restera séparée du traitement local.
