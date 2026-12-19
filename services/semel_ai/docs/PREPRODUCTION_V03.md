# Préproduction v0.3.0 — guide de reprise (16 décembre 2026)

Cette version ne change ni l'architecture de Verinox ni le site existant. Déployer sur une instance distincte, sans activer d'envoi réel. Lire [DEPLOIEMENT.md](DEPLOIEMENT.md), puis suivre la recette. Les anciennes instructions de préproduction v0.2 restent utiles pour le proxy et la recherche.

## Nouvelle installation

Placer le code dans un répertoire dédié, par exemple /opt/ai-outreach-engine, sans écraser un site. Identifier le port 8087 disponible et le proxy actuel. Utiliser un nom de projet Compose dédié.

```bash
bash scripts/install_preprod.sh
docker compose -p ai-outreach-preprod exec web python -m app preflight
```

Le script démarre seulement le socle web/worker en simulation et n'altère pas les services système. Pour le compte initial, suivre la commande affichée. Ne pas relancer la création de compte sur une base existante. Pour vérifier le rendu, accéder via le proxy HTTPS isolé (ou via tunnel SSH de test).

## Migration d'une instance v0.2

1. Relever le nom de projet Compose, l'image actuelle, les volumes et le chemin de configuration. Suspendre les campagnes et arrêter le worker avant la sauvegarde. Conserver la configuration personnelle, les secrets et une copie de la version précédente.
2. Sauvegarder SQLite avec le script de sauvegarde de la version déployée, exporter la sauvegarde hors du volume. Vérifier sur une instance de test séparée l'intégrité et la récupération. Protéger les sauvegardes ; ne rien publier sur Git.
3. Sur cette copie, remplacer uniquement les fichiers du projet par la v0.3. Conserver .env et la configuration de boîte ; définir SEND_MODE=simulate. Vérifier le nouveau champ optionnel MFA_KEY.
4. Recréer web et worker avec `docker compose -p ai-outreach-preprod up -d --build web worker` (remplacer le nom de projet si nécessaire et ne pas mélanger les volumes). Le démarrage applique la migration SQLite v3. Contrôler logs, preflight, compteurs, messages existants et droits.
5. Dérouler la recette au complet. En cas d'échec, arrêter les deux services et restaurer **la sauvegarde v2** avec le code v0.2 dans un volume séparé, toujours en simulation. Ne pas exécuter l'ancien code sur une base migrée.

## Activer la double authentification

Générer une clé dédiée *sur le serveur*, en terminal privé :

```bash
python3 -c 'import base64,secrets; print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())'
```

Insérer la valeur dans MFA_KEY du .env privé (permissions 0600) et recréer web + worker. Sauvegarder la clé chiffrée séparément de la base. Ne pas la publier ni la partager. Vérifier NTP/horloge du serveur. Dans le portail, sélectionner « Activer la MFA », saisir le mot de passe, ajouter la clé d'inscription manuelle dans une application TOTP, puis confirmer le code. Copier les codes de récupération dans un coffre sécurisé. Une nouvelle connexion est requise ; attendre le prochain code si le précédent vient d'être utilisé. La MFA doit être activée pour chaque compte humain concerné ; prévoir les procédures de récupération et une limitation de tentatives au proxy. Les clés d'intégration restent distinctes.

Si le téléphone et les codes sont perdus, un administrateur ayant accès au terminal du serveur peut réinitialiser explicitement le facteur secondaire du compte (avec saisie de confirmation) :

```bash
docker compose -p ai-outreach-preprod exec web python -m app reset-mfa --email ADMIN@example.org
```

Cette action révoque sessions et validations en attente. Réinscrire immédiatement le compte. Ne pas désactiver le facteur juste pour contourner une erreur. Ne pas modifier MFA_KEY seule après inscription sans procédure de récupération ; le système ne fournit pas encore de rotation transparente de cette clé.

## Minimisation des données

Selon la politique validée par le responsable, par espace :

```bash
# Aperçu sans modification
docker compose -p ai-outreach-preprod exec web python -m app redact-old --workspace 1 --days 180
# Seulement après validation et sauvegarde
docker compose -p ai-outreach-preprod exec web python -m app redact-old --workspace 1 --days 180 --apply
```

Exemple de durée arbitraire, à adapter aux besoins et obligations. Cette commande enlève certains extraits et notes anciennes, mais conserve événements, compteurs, contacts, messages et exclusions ; elle ne remplace pas un traitement complet des données, de la base, des sauvegardes ou des journaux.

## Acceptation

Vérifier le lot de validation, la réception de réponses/STOP et les rapports DSN sur des adresses de test autorisées, la séparation des espaces, l'état des tâches, la protection du service et l'usage des ressources réelles. Les résultats SMTP acceptés ne sont pas des lectures. Ne pas activer une campagne réelle avant ce contrôle et une revue de sécurité et des règles applicables.
