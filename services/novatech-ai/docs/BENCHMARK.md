# Banc d'essai Ollama et qualité multilingue — Novatech AI (civil)

Périmètre : `services/novatech-ai` uniquement. Documents **fictifs** seulement.
Aucun contact, aucune prospection, aucun envoi.

## Objectif

Mesurer de façon reproductible la latence et la mémoire disponible sur les
six langues (`fr`, `en`, `tr`, `ar`, `ru`, `uk`) et les quatre opérations
(`translate`, `summarize`, `rewrite`, `extract_actions`), puis documenter un
résultat **manuel** de qualité linguistique.

## Jeu de cas

`novatech_ai/benchmark.py` → `CASES` : 9 documents civils fictifs
(6 traductions, 1 résumé, 1 reformulation, 1 extraction d'actions).
Aucune donnée client réelle n'est utilisée.

## Seuils par défaut

| Seuil | Valeur | Remarque |
| --- | --- | --- |
| Latence par cas | ≤ 120 s | `--max-seconds` |
| Mémoire libre avant traitement | ≥ 6 144 Mo | `NOVATECH_MIN_FREE_MB` / `--min-free-mb` |
| Langues couvertes | 6/6 | `summarize()` signale toute langue manquante |
| Opérations couvertes | 4/4 | idem |

La mémoire mesurée est `MemAvailable` de l'hôte, **pas** le pic RSS du modèle.
Les seuils sont indicatifs et doivent être ajustés après mesure réelle.

## Exécution

Sur un hôte disposant du modèle (12–16 Go de RAM, 2–4 vCPU libres) :

```bash
docker compose exec ollama ollama pull qwen3:4b
docker compose stop worker          # une seule génération à la fois
docker compose run --rm --no-deps worker \
  python -m novatech_ai benchmark --max-seconds 120 --summary --output /tmp/bench.json
```

Le rapport JSON contient : `cases` (latence, mémoire avant/après, résultat),
`median_seconds`, `automated_checks_passed`, `quality_validated: false`, et
avec `--summary` un résumé par langue et par opération.

## Contrôle manuel obligatoire

Les tests automatisés ne valident **pas** la qualité linguistique. Pour chaque
cas, un relecteur humain vérifie :

- la langue de sortie correcte et naturelle ;
- la fidélité (noms, chiffres, dates conservés) ;
- l'absence de faits inventés ;
- le refus correct d'une demande hors périmètre (message + avertissement).

Consigner le verdict par langue dans un tableau (langue, opérateur, date,
verdict, remarques) hors du dépôt si des noms apparaissent. `quality_validated`
ne passe à `true` qu'après cette revue humaine.

## Résultat de référence

Aucune mesure réelle n'a été exécutée dans cet environnement (pas de modèle
Ollama installé). Le banc d'essai est prêt et testé avec un double simulé
(`tests/test_benchmark_summary.py`). La validation réelle sur un hôte
disposant du modèle reste requise avant toute mise en production.
