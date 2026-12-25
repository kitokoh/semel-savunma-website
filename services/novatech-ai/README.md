# Novatech AI

Version 0.1 — moteur IA privé et autonome pour les usages civils (Leopardo et autres applications civiles). Ce premier lot développe le cœur de traitement documentaire : traduction, résumé, reformulation et extraction d'actions. Il est indépendant des sites clients. Il n'intègre aucune prospection, aucune messagerie ni aucun envoi.

## Intégration au monorepo

Ce service autonome réside dans `services/novatech-ai/`. Il est dédié au traitement des documents civils. Il ne modifie pas le site, le module `services/semel_ai/`, leurs bases de données ni leurs mécanismes de messagerie. Il ne contient aucune fonctionnalité de prospection ou d'envoi. Depuis la racine du dépôt, commencer par `cd services/novatech-ai`. Toutes les commandes suivantes s'exécutent depuis ce dossier. Le workflow GitHub Actions dédié se trouve à la racine du monorepo et exécute uniquement les tests de ce service.

## Architecture

Application cliente (backend) → FastAPI → PostgreSQL → worker Python → Ollama/Qwen3 4B.
Les travaux restent en base après un redémarrage. Un jeton d'accès distinct par entreprise limite la lecture et les décisions à son propre espace. Le worker conserve l'état de traitement, les erreurs et les événements, et restitue un résultat à examiner. Une décision d'approbation clôt le traitement sans déclencher d'action externe.

- IA locale uniquement; le protocole Provider permet d'ajouter d'autres moteurs après examen des coûts et des règles de confidentialité.
- Langues demandées : fr, en, ar, tr, ru, uk. La qualité réelle doit être contrôlée avec le modèle installé.
- 50 travaux par entreprise et par jour UTC par défaut (réglable au provisionnement).
- Par défaut, nouveau traitement entre 01h et 06h, Europe/Istanbul. Un traitement déjà lancé peut finir après 06h. Une génération simultanée par installation (un seul worker dans Compose).
- Ollama est déchargé après chaque résultat. La mémoire disponible est vérifiée avant un nouveau traitement. Ce contrôle Linux est indicatif et ne remplace pas la supervision du site ni un test de charge.

## Démarrage sur VDS Linux (essai isolé)

Prérequis : Docker Compose, espace disque suffisant et ressources validées. Prévoir 12 à 16 Go de RAM totale pour un premier essai, 2 à 4 vCPU libres pendant le calcul, environ 15 Go disponibles au minimum pour les images et le modèle. Ce sont des estimations. Le VDS actuel de 4 Go ne doit pas héberger le modèle sans validation séparée.

1. Copier .env.example vers .env et générer un mot de passe aléatoire alphanumérique de 32 caractères minimum dans POSTGRES_PASSWORD. Ne jamais versionner ce fichier.
2. Lancer la pile et télécharger le modèle local.

```bash
docker compose up -d --build
docker compose exec ollama ollama pull qwen3:4b
docker compose exec worker python -m novatech_ai smoke
docker compose exec api python -m novatech_ai tenant-add "Leopardo Test"
```

La commande smoke envoie un exemple fictif dans les six langues à Ollama. Vérifier manuellement les textes et les chiffres. Le test CLI ignore les heures de traitement : le réserver à une plage de test où les ressources sont disponibles. Conserver le jeton du tenant dans un gestionnaire de secrets. Ne pas le mettre dans le frontend ni dans le dépôt.

Le port est configurable avec `NOVATECH_API_PORT` (8091 par défaut, vérifier sa disponibilité). Le port API est accessible seulement depuis l'hôte (127.0.0.1:8091). Ne pas exposer directement PostgreSQL, Ollama ou les jetons. Une application hébergée sur un autre VDS nécessitera un lien privé ou HTTPS authentifié via un proxy, avec limitation de débit et de taille. La configuration réseau doit être validée avant la production.

## Utilisation (exemples fictifs)

Documentation OpenAPI : http://127.0.0.1:8091/docs.
L'application cliente doit s'authentifier avec Authorization: Bearer suivi du jeton délivré. Exemple :

```bash
curl -fsS http://127.0.0.1:8091/health
curl -fsS http://127.0.0.1:8091/v1/jobs \
  -H "Authorization: Bearer ${NOVATECH_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"operation":"translate","language":"tr","source":"The stationery shop opens at 9.","idempotency_key":"example-001"}'
```

| Route | Fonction |
|---|---|
| GET /health | Service HTTP |
| GET /ready | Connexion à la base + table tenants |
| GET /v1/capabilities | Langues et opérations accessibles |
| POST /v1/jobs | Créer le travail avec clé d'idempotence |
| GET /v1/jobs | Lister les travaux de l'entreprise |
| GET /v1/jobs/{id} | Résultat et journal |
| POST /v1/jobs/{id}/decision | Corps JSON {"decision":"approve"}, "reject" ou "cancel" |

Les dates API sont des secondes Unix UTC. Le champ optionnel available_at reporte le traitement jusqu'à la date donnée, dans la prochaine plage autorisée. Un même identifiant de requête avec un texte différent reçoit 409. Le résultat validé demeure en base. Une approbation ne publie rien.

## Tests hors ligne

```bash
python -m unittest discover -v
```

Les tests de logique utilisent SQLite et un modèle simulé. Pour tester aussi les routes HTTP, installer requirements-dev.txt. Pour tester PostgreSQL, définir NOVATECH_TEST_POSTGRES_URL vers une base de test jetable. Le test crée puis retire un schéma isolé. La CI contient les deux ensembles de tests. Aucune génération réelle sans Ollama et modèle installé.

## Exploitation et limites

- SQLite est réservé au développement. En production, sauvegarder PostgreSQL, valider une restauration et prévoir une politique de rétention des documents et résultats.
- Un jeton de service par entreprise, avec accès complet dans cet espace. Identité individuelle, rôles opérateur/validateur, rotation et révocation via interface restent à concevoir avant une utilisation multi-utilisateur.
- Les erreurs réseau sont retentées au plus trois fois; une tâche abandonnée par un crash se débloque après expiration du bail. Une réponse tardive est ignorée. Le modèle n'a aucun accès à une boîte mail ou à Internet.
- Les tests automatisés ne valident pas la qualité des générations. Contrôler les six langues sur des documents civils fictifs, les ressources disponibles, la latence et la fiabilité avant déploiement. Aucune API payante n'est intégrée.
- Cette version ne contient ni interface graphique React, ni import de contacts, ni collecte web. Les modules ultérieurs seront traités séparément pour les besoins civils. Aucun envoi automatisé ni connecteur militaire.
- Les images Docker et dépendances ont des versions majeures/plages initiales; figer versions/digests après qualification et effectuer l'audit de vulnérabilités avant production.

Références techniques : https://github.com/ollama/ollama/blob/main/docs/faq.mdx et https://www.postgresql.org/docs/current/sql-select.html .


## Version 0.3 — recette civile isolée

- Fournisseurs interchangeables explicites (`ProviderConfig`, `build_provider`) :
  Ollama local par défaut, alternative externe désactivée par défaut et
  jamais sélectionnée implicitement. Voir `docs/INTEGRATION.md`.
- Contrat d'intégration et exemple client backend : `docs/INTEGRATION.md`,
  `examples/civil_backend_example.py`.
- Sécurité, rôles, rotation, rétention, sauvegarde/restauration :
  `docs/SECURITY.md`.
- Banc d'essai reproductible et seuils : `docs/BENCHMARK.md`
  (`python -m novatech_ai benchmark --summary`).
- Recette de préproduction, ressources et retour arrière :
  `docs/RECETTE_DEPLOIEMENT.md` (`python -m novatech_ai preflight`).

## Version 0.2 (branche de préparation)

Console autonome à /console/, clés par rôle, rotation/révocation, rétention manuelle, banc d'essai synthétique et client backend de démonstration. Voir [OPERATIONS.md](OPERATIONS.md) pour les commandes, la procédure de recette et les limites. Le modèle réel et les applications civiles ne sont pas encore connectés. L'adaptateur externe reste limité à une évaluation de fixtures avec transport injecté; aucun prestataire actif.
