# Rapport de recette — AI Outreach Engine v0.4.0

**16 décembre 2026 — étape locale validée, production non autorisée.**

## Résultats mesurés

| Contrôle | Résultat |
|---|---|
| Suite automatisée (48 tests historiques + 3 nouveaux tests du banc IA) | **51/51 réussis** |
| Recette HTTP, serveur Uvicorn et worker indépendants | **23/23 contrôles réussis** |
| Recette HTTP avec affinité limitée à deux CPU | **23/23 contrôles réussis** |
| Charge de lecture (500 contacts, 5 sessions simultanées, 150 requêtes) | p95 global **126,4 ms**, cible ≤1 000 ms |
| Même charge, deux CPU autorisés | p95 global **79,7 ms**, cible ≤1 000 ms |
| Restauration d'une copie de la sauvegarde, test MFA, contacts, message simulé et exclusion | **0,881 s** (local) ; **0,633 s** (deux CPU) |
| Banc d'évaluation IA sur 30 cas en trois langues | 30/30 appels au **service fictif** réussis ; qualité réelle non évaluée |
| JavaScript et compilation Python | Syntaxe vérifiée |
| E-mails transmis à Internet | **0** |

Les métriques détaillées sont dans resultats/recette-http-locale.json, resultats/recette-http-2cpu.json et resultats/recette-ia-fictive.json. Les 150 lectures portent sur overview, contacts et analytics, 50 par route, 5 sessions authentifiées. Les mesures ont été obtenues dans une base de démonstration ; la deuxième exécution a été limitée à deux CPU par affinité Linux, sans simulation précise de la RAM, du disque ni des autres services du VDS. La différence entre les deux mesures n'établit pas une amélioration attribuable à la restriction CPU. Le temps de restauration ne comprend ni transfert hors hôte ni panne réelle et ne valide pas le RTO de production. Les deux évaluations utilisent des répertoires temporaires séparés.

## Contrôles observés
- HTTP en boucle locale, page HTML et ressources statiques servies, présence d'en-têtes de protection.
- Séparation CML/Leopardo, permissions de lecture, clé API révocable, import de 500 contacts fictifs, exclusion.
- Protocole IA/recherche fictif, préparation synchrone et asynchrone, recherche récurrente.
- Validation exacte, pause de l'espace et retrait des approbations, reprise sans transmission spontanée.
- Worker distinct, verrou exclusif, message simulé, aucune tentative SMTP/IMAP réelle.
- Activation MFA, révoquer les sessions, code de récupération et contrôle anti-rejeu.
- Sauvegarde privée en ligne et démarrage isolé d'une copie restaurée ; intégrité SQLite et état métier conservés.

## Rejouer la recette locale

Dans le module ai-outreach-engine, sur Ubuntu ou un environnement Linux de test disposant de Python 3.12 et de requirements-dev.txt :

```bash
python -m unittest -v
node --check app/static/app.js
python scripts/recette_locale.py --output /tmp/recette-outreach-unique.json
```

Le script ne réutilise pas la base de données, les identifiants, la messagerie ou les endpoints IA existants. Il impose SEND_MODE=simulate, démarre un endpoint HTTP fictif en loopback, fait les opérations via le vrai service Uvicorn, crée des comptes éphémères et termine ses processus. Le rapport exige un nouveau nom de fichier. Ne pas confondre ce banc avec un test Docker ou une installation sur Verinox.

En option, si deux CPU 0 et 1 sont autorisés par le système :

```bash
taskset -c 0,1 python scripts/recette_locale.py --output /tmp/recette-outreach-2cpu-unique.json
```

Le choix des CPU doit être adapté à l'affinité autorisée par l'hôte.

## Banc de recette Ollama — étape suivante

Le corpus contient 30 scénarios fictifs : 10 en français, 10 en anglais et 10 en turc, y compris informations partielles, contradiction, relance et instruction externe non fiable. Le script ne lit pas une base clients, ne transmet aucun e-mail et refuse les endpoints IA externes. Les sorties et la latence sont enregistrées dans JSON ; chaque brouillon demeure marqué "human_review": "pending". 30/30 appels à un faux serveur ont vérifié le fonctionnement du banc, **pas la qualité du modèle réel**.

```bash
# Inspecter le corpus sans accès réseau
python scripts/recette_ia_locale.py --list-only --output /tmp/corpus-outreach-unique.json
# Avec un vrai Ollama local déjà installé et un modèle déjà téléchargé
python scripts/recette_ia_locale.py --url http://127.0.0.1:11434 --model qwen3:4b --limit 3 --output /tmp/ollama-smoke-unique.json
# Ensuite seulement, les 30 scénarios :
python scripts/recette_ia_locale.py --url http://127.0.0.1:11434 --model qwen3:4b --output /tmp/ollama-30-unique.json
```

Dans un conteneur rattaché au réseau Docker privé contenant le service Ollama, on peut utiliser explicitement --url http://ollama:11434, après avoir vérifié que ce nom désigne bien le service interne. Ne publier aucun port Ollama. Le test peut prendre plusieurs minutes sur CPU. Sur un VDS hébergeant déjà un site et la messagerie, commencer par 3 cas, arrêter si la disponibilité des services est affectée ; ne lancer le corpus complet qu'après inventaire de la marge mémoire/CPU.

## Décision d'exploitation

**GO pour une recette de préproduction isolée en simulation. NO-GO pour une mise en production réelle à cette date.**

| Étape de recette du cahier des charges | État |
|---|---|
| A — tests locaux, migration, audit ciblé | Réussie |
| B — inventaire de Verinox, marge, proxy, volumes et sauvegarde | Non réalisé : accès VDS absent |
| C — recette simulation, droits, MFA, API, sauvegarde | Réussie localement ; déploiement Docker et navigateur réels à valider |
| D — modèle et recherche réels, revue humaine des 30 cas | Banc prêt ; tests réels non exécutés |
| E — vraie boîte dédiée, TLS SMTP/IMAP, STOP/DSN | Tests de protocole fictifs historiquement réussis ; fournisseur réel non validé |
| F — activation réelle | Non autorisée ; attendre les critères de recette et approbations |
| G — suivi qualité 30/60/90 jours | À réaliser après feu vert |

Aucun accès au vrai dépôt GitHub, au disque Windows ni au serveur Verinox n'a été obtenu dans cet environnement. Docker et Ollama sont absents ; le binaire Chromium n'est pas disponible. Le rendu visuel n'a donc pas été inspecté en navigateur. Ne pas présenter les tests locaux comme une installation réelle ni comme une garantie d'absence de régression.
