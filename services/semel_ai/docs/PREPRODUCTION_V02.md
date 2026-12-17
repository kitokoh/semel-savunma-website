# AI Outreach Engine v0.2.0 — Mise en préproduction sur Verinox

**But :** installer un environnement isolé sur Ubuntu, en simulation, sans modifier les sites, la messagerie, le proxy ni les bases des autres applications. Les 2 vCPU / 4 Go / 40 Go actuels peuvent être insuffisants selon la charge réelle. Ne lance pas Ollama local et SearXNG ensemble avant d'avoir mesuré les ressources. Tu peux conserver l'IA sur un second serveur.

## Avant l'installation

- Préparer le dépôt GitHub privé ou transférer le dossier extrait sur le serveur.
- Vérifier que Docker Engine et Docker Compose sont installés et que l'administrateur dispose des droits nécessaires.
- Relever `free -h`, `df -h`, `nproc`, `sudo ss -lntup`. Vérifier la disponibilité du port loopback 8087 et effectuer une sauvegarde du serveur. Ne pas supprimer de service ni de volume existant.
- Prévoir un sous-domaine et un proxy HTTPS existant si l'instance doit être accessible en ligne. L'accès Internet public requiert au préalable la revue sécurité et les tests de recette.

## Installation isolée dans un nouveau dossier

```bash
cd ai-outreach-engine
bash scripts/install_preprod.sh
docker compose -p ai-outreach-preprod exec web python -m app admin --email TON_ADRESSE --workspace CML
docker compose -p ai-outreach-preprod exec web python -m app preflight
docker compose -p ai-outreach-preprod logs --tail=80 web worker
```

Le script **refuse SEND_MODE différent de simulate**, ne lance que web et worker, et n'installe ni n'augmente le serveur. Le projet Compose et son volume sont nommés séparément. Ne pas exécuter la commande de création de l'administrateur si le compte existe déjà.

Le serveur web écoute uniquement sur 127.0.0.1:8087. Pour tester depuis ton ordinateur avec un tunnel SSH :

```bash
ssh -L 8087:127.0.0.1:8087 TON_UTILISATEUR@TON_SERVEUR
```

Pour un test local **uniquement**, définir SECURE_COOKIE=0 dans .env et recréer les conteneurs avant de visiter http://127.0.0.1:8087. Pour un accès HTTPS, remettre SECURE_COOKIE=1 et configurer le proxy existant. Ne pas exposer le port via pare-feu, ni publier Ollama/SearXNG.

## Connexion de l'IA

Si le serveur dispose d'une marge de RAM et de disque suffisante :

```bash
docker compose -p ai-outreach-preprod --profile local-ai up -d
docker compose -p ai-outreach-preprod exec ollama ollama pull qwen3:4b
```

Sinon, configure OLLAMA_URL pour une instance distante sur réseau privé. Définis OLLAMA_MODEL selon le modèle effectivement installé. Vérifier avec le préflight volontaire (`--connect`) et un premier brouillon fictif. Une API compatible externe requiert HTTPS et une configuration explicite ; elle peut engendrer des frais et transmettre des données à un tiers.

## Recherche organisationnelle

```bash
python3 scripts/prepare_search.py
# Modifier .env pour inclure : SEARXNG_URL=http://searxng:8080
docker compose -p ai-outreach-preprod --profile local-search up -d
```

Le script crée un dossier de configuration privé avec une clé aléatoire, sans écraser un fichier existant. Le service recherche via les moteurs configurés ; il n'est pas un annuaire d'adresses et sa disponibilité dépend des moteurs amont. Le profil ne publie aucun port. Le format JSON doit être activé dans `search.formats`. Références officielles consultées le 15 décembre 2026 : https://docs.searxng.org/admin/installation-docker.html ; https://docs.searxng.org/dev/search_api.html ; https://docs.searxng.org/admin/settings/settings_search.html .

Le profil peut aussi être remplacé par une instance administrée ailleurs. Ne lance pas ce service sur le VDS actuel s'il manque de ressources.

## Test guidé dans le portail (simulation obligatoire)

1. Se connecter puis créer un espace Leopardo à côté de CML.
2. Configurer une signature de démonstration par espace et une adresse fictive (ex. test@example.invalid).
3. Créer quelques contacts fictifs documentés, vérifier un contact, créer une campagne et générer son brouillon ou le rédiger manuellement.
4. Vérifier l'aperçu, valider, observer la transition queued → simulated. Aucun envoi externe.
5. Vérifier que l'espace Leopardo ne contient pas les contacts de CML.
6. Configurer une recherche récurrente d'organisations : choisir 24 h / 72 h / 7 jours, examiner les résultats, contrôler l'URL source ; associer une adresse professionnelle sourcée uniquement si elle est autorisée. Le contact reste non vérifié.
7. Activer éventuellement la préparation de relance en campagne. En mode simulation, aucune relance sur un message simulé ; après un véritable message accepté et une synchronisation IMAP complète, un brouillon peut être proposé sous conditions. L'envoi exige toujours une validation.
8. Désactiver un utilisateur de test et vérifier que sa session n'est plus valide. Changer un mot de passe et vérifier que les validations planifiées concernées reviennent en brouillon.
9. Examiner l'état du worker, les journaux et les sauvegardes.

## Préflight de connectivité (facultatif)

```bash
docker compose -p ai-outreach-preprod exec web python -m app preflight --connect
```

La commande ne transmet aucun mail. Elle effectue les contrôles de connexion TLS/NOOP SMTP, IMAP en lecture seule, les modèles Ollama et l'API JSON de SearXNG. Ne configure qu'une boîte dédiée aux essais. Elle ne fait aucun appel à une API IA payante.

## Mise à niveau depuis une installation v0.1 existante

Si la v0.1 a déjà été réellement installée, **conserver le même nom de projet Compose**, et ne pas créer de second service pointant vers le même volume en fonctionnement.

1. Basculer l'instance existante en simulate et arrêter son worker. Relever le nom de projet et confirmer la bonne base sur le volume. Sauvegarder :
   ```bash
   docker compose stop worker
   docker compose exec web python scripts/backup.py /data/pre-v02.db
   docker compose cp web:/data/pre-v02.db ./pre-v02.db
   ```
2. Copier et sécuriser la configuration et la sauvegarde **hors de Git**. Tester une restauration sur une instance séparée. Ne pas remplacer les secrets ni les paramètres existants.
3. Mettre à jour le code depuis le dépôt privé, arrêter web, conserver le même volume, confirmer SEND_MODE=simulate et construire v0.2 :
   ```bash
   docker compose stop web
   docker compose up -d --build web worker
   docker compose exec web python -m app preflight
   ```
   Adapte toutes les commandes au même `-p` que l'installation existante.
4. La migration SQLite ajoute les tables et champs de v0.2 sans supprimer les données. Elle fixe user_version=2. Ne pas redémarrer l'ancien code sur une base v0.2 ; revenir à v0.1 uniquement en restaurant la sauvegarde vérifiée dans un environnement isolé avec le worker en simulation. Un worker interrompu lors d'un envoi réel transforme cet envoi en incident incertain au redémarrage, sans réessai.
5. Tester l'ensemble de la recette. Aucune approbation de simulation ne peut devenir un envoi réel lors d'un changement de mode.

## Avant tout envoi réel

Le code est prêt pour une recette, **pas pour un déploiement public non contrôlé**. Vérifier HTTPS, accès, sauvegardes, identité du domaine, droits des contacts, exclusions, débit, protection des données et paramètres réels SMTP/IMAP. Documenter le consentement ou une justification légalement vérifiée et appropriée ; aucune quête automatique d'adresses personnelles. Les règles et la délivrabilité dépendent du fournisseur et de la juridiction.

Les tests de protocole locaux n'établissent pas la délivrabilité réelle ni l'authenticité des domaines. Ne jamais partager de mots de passe, clés ou accès SSH dans Git. La prochaine étape est un test sur la boîte de démonstration Verinox, contrôlé par l'administrateur.
