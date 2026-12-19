# SEMEL AI — moteur unifié de prospection (base v0.4.0)

Application web de prospection professionnelle assistée par IA, multi-entreprises, auto-hébergée. Un même service peut gérer CML, Leopardo et d'autres produits, avec des contacts, signatures, campagnes, comptes et règles propres à chaque espace.

**État : version de préproduction renforcée (développement), à valider en préproduction.** Pas de compte externe ni d'envoi réel effectué durant le développement. Par défaut : simulation. Aucun abonnement IA requis avec Ollama local. Ne pas activer l'envoi réel avant les contrôles du guide de déploiement.

## Fonctionnalités implémentées

- Espaces indépendants, rôles lecteur / rédacteur / responsable et administrateur global.
- Contacts manuels et import CSV, conversion locale CSV/XLSX du pilote historique, dédoublonnage, source et vérification humaine obligatoires avant rédaction.
- Recherche d'organisations via SearXNG (profil Docker facultatif), résultats sourcés et dédoublonnés, plans récurrents, revue et association à un contact non vérifié.
- Campagnes actives/suspendues, brouillons manuels, Ollama ou API compatible activée explicitement, génération en arrière-plan par lot de 10 contacts.
- Aperçu exact, validation explicite par un responsable, planification avec fuseau horaire, signature et mention d'exclusion.
- Simulation sans réseau SMTP/IMAP, puis envoi SMTP chiffré si double activation serveur/boîte. Cadence prudente, pas de réessai automatique ambigu.
- Suivi IMAP des réponses corrélées, exclusion STOP, arrêt automatique des relances et préparation d'une seule relance après un délai minimal, automatique sur option du responsable, sans envoi automatique.
- Mémoire des évaluations et des consignes par espace, réutilisée dans les futurs prompts. Ce n'est pas un entraînement des poids du modèle.
- Clés d'intégration révocables et limitées à un espace, opérations de préparation uniquement.
- Historique d'activité, état du worker, verrou exclusif, récupération des tâches et incidents, sauvegarde SQLite et migration versionnée.
- Changement de mot de passe, retrait des membres, désactivation des comptes et révocation des validations planifiées.
- **v0.3** : validation groupée atomique de dix messages maximum, après relecture de chaque destinataire, expéditeur, contenu et date.
- **v0.3** : traitement des refus SMTP et notifications DSN corrélées, exclusion des rebonds définitifs et suspension des contacts en cas de retard connu.
- **v0.3** : tableau de bord de campagne, qualification manuelle des réponses, historique des évaluations et mémoire prioritaire de la campagne.
- **v0.3** : double authentification TOTP facultative, codes de récupération à usage unique, réinitialisation restreinte à l'administrateur serveur et commande de réduction des données anciennes.
- **v0.4** : suspension des transmissions par espace, réexamen des approbations après changement d'identité, clés API limitées en portée et en durée, nouvelle vérification des droits avant écriture.
- **v0.4** : suivi IMAP lié au compte de messagerie, blocage des boîtes partagées entre espaces live, protection de la file IA, dernière évaluation par message et sauvegarde privée vérifiée.

## Démarrage local rapide (sans Docker)

Python 3.12 recommandé. Dans le dossier du projet :

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
export SECURE_COOKIE=0
export SEND_MODE=simulate
python -m app admin --email admin@example.org --workspace CML
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Dans un second terminal, avec le même environnement et dossier :

```bash
source .venv/bin/activate
export SEND_MODE=simulate
python -m app worker
```

Ouvre http://127.0.0.1:8000, connecte-toi et définis l'identité d'envoi. Tu peux tester sans IA ni mail réel en créant un brouillon manuellement. Pour Ollama installé sur ta machine, démarre-le, puis :

```bash
ollama pull qwen3:4b
export OLLAMA_URL=http://127.0.0.1:11434
export OLLAMA_MODEL=qwen3:4b
```

Redémarre **le web et le worker** avec ces variables. Le modèle est un choix initial, remplaçable par configuration. Vérifie les licences, la compatibilité du modèle avec le JSON et les performances sur ton matériel.

## Installation Docker sur Verinox

Lire [Déploiement](docs/DEPLOIEMENT.md) avant toute modification système. Après installation des prérequis Docker et Compose :

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec web python -m app admin --email admin@example.org --workspace CML
```

Pour un nouveau déploiement isolé de préproduction, utilise de préférence `bash scripts/install_preprod.sh`, puis les commandes qu'il affiche, avec le nom de projet Compose `ai-outreach-preprod` sur **toutes** les commandes. Ne mélange pas les deux noms de projet.

Le port 8087 est lié à 127.0.0.1 sur le serveur. Configure un proxy HTTPS existant vers ce port (pas d'exposition directe). Pour un test local uniquement, SECURE_COOKIE=0 et tunnel SSH, puis réactiver les cookies sécurisés en production.

Si tu disposes d'assez de ressources pour l'IA sur le même serveur :

```bash
docker compose --profile local-ai up -d
docker compose exec ollama ollama pull qwen3:4b
```

Le port Ollama n'est pas publié. Pour l'héberger ailleurs, configure OLLAMA_URL via réseau privé, VPN ou proxy HTTPS authentifié sans exposer Ollama publiquement (le proxy doit être compatible avec le client ; ne mets pas de secrets dans l'URL). Redémarre web et worker après chaque changement d'environnement.

## Recherche récurrente auto-hébergée

Pour installer SearXNG sur le même réseau Docker sans publier son port :

```bash
python3 scripts/prepare_search.py
# Dans .env : SEARXNG_URL=http://searxng:8080
docker compose --profile local-search up -d
```

Si tu as lancé le script de préproduction, ajoute `-p ai-outreach-preprod` à la commande. L'onglet Recherche permet de conserver les résultats, programmer une recherche récurrente (24 h, 72 h ou une semaine) et associer manuellement une adresse professionnelle vérifiée à une organisation. Une seconde validation du responsable reste nécessaire.

## Préflight

```bash
docker compose exec web python -m app preflight
# Option volontaire : vérifie les connexions de services, sans envoyer d'e-mail :
docker compose exec web python -m app preflight --connect
```

`--connect` effectue une authentification TLS de test sur les boîtes configurées, vérifie Ollama et lance une requête de recherche bénigne. Il ne teste pas les API IA payantes et ne transmet aucun mail.

## Test fonctionnel

```bash
python -m unittest -v
node --check app/static/app.js
```

Les tests automatisés utilisent une base temporaire, des mocks et des serveurs de protocole fictifs HTTP, SMTP/TLS et IMAP/TLS sur 127.0.0.1. Aucun message n'est transmis à Internet. Voir [Recette](docs/RECETTE.md).

## Intégration dans tes sites

Créer une clé API à partir de l'espace voulu. Conserver la clé exclusivement côté serveur de CML, Leopardo, etc. Le site externe peut proposer un onglet d'administration ouvrant le portail, ou interroger l'API en backend. Ne pas mettre de clé dans le JavaScript distribué aux navigateurs.

Un exemple Python sans dépendance externe se trouve dans [examples/outreach_client.py](examples/outreach_client.py).

Voir [API](docs/API.md) et le schéma JSON disponible sur /api/openapi.json. La validation reste possible uniquement dans une session humaine. L'intégration SSO et le module d'administration natif de chaque site sont à développer selon leurs technologies existantes.

## Documentation

- [Cahier des charges et périmètre](docs/CAHIER_DES_CHARGES.md)
- [Architecture et sécurité](docs/ARCHITECTURE.md)
- [Déploiement sur Ubuntu / Verinox](docs/DEPLOIEMENT.md)
- [API et intégration](docs/API.md)
- [Recette et plan de tests](docs/RECETTE.md)
- [Feuille de route](docs/ROADMAP.md)
- [Préproduction v0.3, migration et MFA](docs/PREPRODUCTION_V03.md)
- [Guide historique v0.2](docs/PREPRODUCTION_V02.md)
- [Bilan de validation](docs/BILAN_VALIDATION.md)
- [Cahier des charges de production v1.0](docs/CAHIER_DES_CHARGES_PRODUCTION.md)
- [Audit technique et risques](docs/AUDIT_V04.md)
- [Exploitation et maintenance](docs/EXPLOITATION.md)
- [Plan qualité IA sur trois mois](docs/QUALITE_IA.md)
- [Rapport de recette locale et bancs reproductibles](docs/RECETTE_PREPRODUCTION_EXECUTEE.md)
- [Passation DevOps pour la préproduction](docs/PASSATION_DEVOPS_RECETTE.md)

## Monorepo SEMEL

Le dossier canonique est `services/semel_ai/` du monorepo SEMEL, réutilisant le chemin du pilote historique. Ne pas ajouter `ai-outreach-engine/` à la racine. Voir [Intégration SEMEL](docs/INTEGRATION_SEMEL.md). Le workflow de tests existant `semel-ai.yml` reste réservé à ce module, sans déploiement.

### Compatibilité du pilote historique

- `python contacts.py fichier.xlsx` (ou `.csv`) valide hors ligne les colonnes `company,email,language,source,approved_contact`. Seules les lignes `yes` sont converties en CSV standard (100 contacts maximum). Copier le résultat dans l’import de contacts de l’application ; les contacts restent **non vérifiés**, aucune adresse n’est envoyée et aucune justification n’est inventée. Le code langue est conservé comme indication dans les notes ; la langue de la campagne reste celle de l’espace, à ajuster par l'administrateur.
- `uvicorn engine:app --host 127.0.0.1 --port 8081` et `uvicorn app.main:app` désignent la **même application ASGI**. Ne lancer qu'une seule instance web. La route de compatibilité `POST /draft` est **désactivée par défaut** ; elle est réservée à un essai en boucle locale hors proxy. Configurer explicitement `SEMEL_ENABLE_LEGACY_DRAFT=1`, `SEMEL_TOKEN` (secret aléatoire d'au moins 32 caractères) et `SEMEL_MODEL` (modèle Ollama local). `python check_local.py` vérifie les six langues sur données fictives dans une base temporaire ; aucune transmission de mail. En production, ne pas activer cette route historique : utiliser l'API multi-entreprises et les clés limitées à un espace.
- Les brouillons du pilote vérifient la présence des identifiants de faits, mais ne garantissent pas la fidélité du texte : une lecture humaine demeure obligatoire.

Exécuter Python, Docker et les tests depuis le dossier du module. Les fichiers .env, mailboxes.json, les bases, les sauvegardes et les journaux privés ne doivent jamais être versionnés. Le port 8087 reste lié au loopback ; vérifier sa disponibilité.

Aucune licence de distribution du code propriétaire n'est imposée : définir la politique de licence avec le propriétaire du projet avant toute publication.
