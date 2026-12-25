# Contrat d'intégration — applications civiles

Périmètre : `services/novatech-ai` (traitement documentaire civil uniquement).
Aucun module existant du site, du commerce ou de la prospection n'est modifié
ni connecté. Les exemples ci-dessous utilisent uniquement des données fictives.

## 1. Contrat API

Base : `http://127.0.0.1:8091` (loopback privé, jamais exposé publiquement).
Authentification : en-tête `Authorization: Bearer <clé>` — une clé par
personne et par rôle, jamais la clé propriétaire dans une page intégrée.

| Méthode | Route | Rôle requis | Corps / réponse |
| --- | --- | --- | --- |
| GET | `/health` | aucun | `{"status":"ok"}` |
| GET | `/ready` | aucun | `{"status":"ready"}` ou 503 |
| GET | `/v1/capabilities` | toute clé | opérations, langues, rôle, quota |
| POST | `/v1/jobs` | owner, operator | `operation`, `language`, `source`, `idempotency_key`, `available_at?` → 201/200 |
| GET | `/v1/jobs?limit=&offset=` | toute clé | liste paginée de l'espace du tenant |
| GET | `/v1/jobs/{id}` | toute clé | travail + journal d'événements |
| POST | `/v1/jobs/{id}/decision` | owner/reviewer (approve, reject) ; owner/operator/reviewer (cancel) | `{"decision":"approve"}` |

Codes d'erreur : 401 clé absente/invalide/révoquée, 403 rôle interdit,
404 travail d'un autre tenant, 409 clé d'idempotence réutilisée avec un texte
différent ou transition d'état invalide, 413 corps trop volumineux,
422 champs invalides, 429 quota journalier atteint.

Règles :
- `source` : 1 à 6 000 octets UTF-8, sans octet nul.
- `idempotency_key` : 8 à 128 caractères `[A-Za-z0-9._-]`. Rejouer la même
  requête renvoie le même travail (200) ; un texte différent avec la même clé
  renvoie 409.
- `operation` ∈ `translate`, `summarize`, `rewrite`, `extract_actions`.
- `language` ∈ `fr`, `en`, `ar`, `tr`, `ru`, `uk`.
- Les dates sont des secondes Unix UTC.
- Une approbation ne publie rien et ne déclenche aucun envoi.

## 2. Exemple client backend

Voir `examples/civil_backend_example.py` (client `DocumentClient`, endpoint
loopback uniquement, clé côté serveur). Le client refuse toute URL non
loopback : un transport distant exige une revue séparée.

```python
import os
from novatech_ai.client import DocumentClient

client = DocumentClient("http://127.0.0.1:8091", os.environ["NOVATECH_OPERATOR_TOKEN"])
job = client.submit("summarize", "fr", "La bibliotheque ferme a 18h.", "library-demo-001")
print(client.get(job["id"])["status"])
```

## 3. Procédure de test (données fictives)

1. Démarrer une instance isolée (`docker compose up -d --build` dans
   `services/novatech-ai`, `.env` de test non versionné).
2. `python -m novatech_ai tenant-add "Leopardo Test"` puis
   `key-add <tenant> "Opérateur test" operator` et
   `key-add <tenant> "Validateur test" reviewer`.
3. Exécuter `examples/civil_backend_example.py` avec la clé opérateur :
   le travail est créé, reste `queued` sans worker, puis passe en `review`
   après traitement.
4. Avec la clé validateur, approuver ou rejeter via la console `/console/`
   ou `POST /v1/jobs/{id}/decision`.
5. Vérifier qu'une clé du tenant B reçoit 404 sur le travail du tenant A.
6. Vérifier qu'une clé `reader` reçoit 403 sur `POST /v1/jobs` et sur toute
   décision.

Tests automatisés correspondants : `tests/test_integration_contract.py`.
