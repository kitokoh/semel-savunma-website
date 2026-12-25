# Recette de préproduction et déploiement isolé — Novatech AI (civil)

Périmètre : `services/novatech-ai` uniquement. **Ne modifie ni Docker ni les
routes de production existants.** La production VDS n'est autorisée qu'après
mesure réelle et autorisation explicite.

## 1. Prérequis de ressources

`python -m novatech_ai preflight` vérifie (lecture seule) :

| Ressource | Minimum | Remarque |
| --- | --- | --- |
| RAM totale | 12 Go | 12–16 Go pour un premier essai |
| RAM disponible | 12 Go | vérifiée avant démarrage |
| Disque libre | 15 Go | images + modèle |
| vCPU libres | 2 | 2–4 pendant le calcul |

Le VDS de production actuel (4 Go) **ne doit pas** héberger le modèle.
`preflight` échoue explicitement sur un hôte insuffisant.

## 2. Configuration de recette

- Copier `.env.example` vers `.env` (non versionné), mot de passe
  alphanumérique de 32 caractères minimum.
- `NOVATECH_PROVIDER=ollama` uniquement ; aucun fournisseur externe en recette
  (`preflight` refuse `external`).
- Port API `127.0.0.1:8091` (loopback), jamais exposé publiquement.
- Secrets dédiés à la recette, jamais ceux de production.

## 3. Recette pas à pas

1. `docker compose up -d --build` puis `ollama pull qwen3:4b`.
2. `python -m novatech_ai preflight` → `resources.ok` et `config.ok` vrais.
3. `/health` et `/ready` répondent 200.
4. `python -m unittest discover -v` (SQLite + PostgreSQL de test).
5. Provisionner deux tenants fictifs ; vérifier l'isolation croisée (404).
6. Arrêter le worker, exécuter le banc d'essai (`docs/BENCHMARK.md`),
   contrôler manuellement les six langues.
7. Vérifier les limites CPU/RAM (`docker stats`) pendant la recette.
8. Vérifier la reprise après redémarrage du worker, l'approbation par un
   `reviewer` et le refus d'un `operator`.
9. Sauvegarde/restauration : voir `docs/SECURITY.md` §4, puis
   `python -m novatech_ai preflight --backup /chemin/backup.dump`.

## 4. Retour arrière

1. Arrêter **uniquement** la pile isolée (`docker compose down`, conserver les
   volumes).
2. Restaurer l'image précédente et, si des données ont changé, la sauvegarde
   vérifiée dans une base jetable puis dans la base de recette.
3. `python -m novatech_ai init-db` (idempotent), vérifier `/health`, `/ready`.
4. Confirmer qu'un travail de test aboutit sur la version précédente.
5. Ne toucher ni au Docker de production, ni aux routes, ni aux bases, ni au
   courrier.

## 5. Critères de sortie de recette

- `preflight` vert (ressources, configuration, sauvegarde restaurée).
- Tests automatisés verts (SQLite + PostgreSQL).
- Banc d'essai exécuté et revue linguistique humaine consignée.
- Isolation entre tenants et séparation des rôles vérifiées.
- Autorisation explicite du responsable avant tout déploiement VDS.

## 6. État actuel

La recette automatisée est prête et testée hors ligne. La mesure réelle sur
un hôte disposant du modèle Ollama et l'autorisation de production restent à
faire : aucune production n'a été modifiée.
