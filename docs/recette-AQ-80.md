# Recette AQ · #80 — Simuler une mise à jour interrompue

Lot AQ · P0. Branche `qa/30-aq-maintenance-reprise`, base `dbfa9194`, dossier
`D:/Codex-Semel/30-aq-maintenance-reprise`. Aucun secret, aucune donnée réelle,
aucun appel de déploiement, aucun accès Docker hôte ni GitHub, aucun push, aucune
fusion. Les essais sont faits dans un **bac local fictif** (dossier temporaire)
avec un faux client Docker, un faux `curl` et un faux `jq`.

## 1. Ce qui a été vérifié

Le script réel `scripts/activate-release.sh` est exécuté après réécriture de
`/opt/semel` vers le dossier temporaire (`$ROOT`). Le fichier exécuté ne contient
plus aucun chemin `/opt/semel` (assertion dans le test). `readlink -f current`
est remplacé par `cat "$ROOT/current"` (pas de lien symbolique natif sous
Windows) : le pointeur de version est un fichier contenant le chemin de la
release active.

Le test dédié est `scripts/maintenance-aq.test.mjs` (7 cas). Les événements sont
consignés dans l'ordre dans `$ROOT/events` par le faux Docker et les faux
helpers ; les assertions comparent cette trace, la sauvegarde décompressée, le
pointeur de version et les liens APK.

Données fictives utilisées :

| Élément | Valeur fictive |
|---|---|
| Révision de la release | `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` |
| Révision précédente (APK retenu) | `bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb` |
| Tag | `v2026.12.30-aq` |
| Sauvegarde SQL | `SELECT 'donnees fictives AQ';` |
| Historique de migrations | journal réel du dépôt (139 entrées), 62 lignes avant migration, 139 après |

## 2. Résultats

| # | Scénario | Trace d'événements | Constat |
|---|---|---|---|
| 1 | Ordre nominal | `webmail, manifests, before, backup, migrate, after, rollout, app, persist` | **conforme** : la sauvegarde est vérifiée (gzip + SQL non vide) avant la migration ; une seule sauvegarde publiée, son contenu décompressé est le dump fictif |
| 2 | Sauvegarde manquante (`pg_dump` en échec) | `webmail, manifests, before, backup` | **conforme** : sortie non nulle, aucune migration, aucun redémarrage, aucun fichier dans `backups/` |
| 3 | Sauvegarde vide | `webmail, manifests, before, backup` | **conforme** : la vérification « SQL non vide » refuse la publication, aucun déploiement |
| 4 | Migration en échec | `webmail, manifests, before, backup, migrate` | **conforme** : ni redémarrage ni contrôle de santé ; la sauvegarde reste publiée |
| 5 | Contrôle de santé rouge | `webmail, manifests, before, backup, migrate, after, rollout, app` | **conforme** : sortie non nulle, aucune persistance de version, aucun reçu `SEMEL_ACTIVATED_B64`, sauvegarde conservée et lisible |
| 6 | Redémarrage | trace nominale | **conforme** : le pointeur de version suit la release validée, le lien APK reste sur la paire retenue (`releases/<précédente>.apk`) |
| 7 | Double déclenchement | 1er : trace nominale ; 2e : `webmail, manifests, after, backup, migrate, after, rollout, app, persist` | **conforme** : les deux activations réussissent, chacune publie une sauvegarde complète (2 fichiers `.sql.gz`, aucun `.part.` restant) |

### 2.1 Ordre imposé par le script (observé)

1. `prepare-webmail-team-caddy-route.py` (webmail) — préparation Caddy ;
2. `android_manifests.py prepare` (manifests) — métadonnées Android ;
3. vérification de l'historique de migrations **avant** sauvegarde (`before`) ;
4. sauvegarde SQL (`backup`) puis contrôle gzip + SQL non vide ;
5. migration (`migrate`) puis vérification de l'historique **après** (`after`) ;
6. `rollout.sh` (rollout) : liens APK, redémarrage, contrôle de santé ;
7. contrôle APK lisible par l'utilisateur applicatif (`app`) ;
8. `/api/health` (`jq`) puis persistance de la release (`persist`).

Toute étape en échec arrête la suite (`set -euo pipefail`) et aucun reçu
`SEMEL_ACTIVATED_B64` n'est imprimé.

### 2.2 Conservation des données

- La sauvegarde pré-déploiement est **publiée avant** la migration et n'est
  supprimée par aucune branche d'échec : elle reste présente et décompressable
  dans les scénarios 2 à 5 (y compris santé rouge).
- Un dump vide ou illisible ne produit aucun fichier dans `backups/` : le script
  n'écrit le fichier final qu'après validation (`ln` du fichier temporaire).
- L'historique de migrations est contrôlé deux fois (avant et après) ; une
  migration incomplète ou un historique modifié arrête le script.
- Le pointeur de version (`current`) n'est réécrit que par `rollout.sh`, après la
  migration et les vérifications d'APK. Sur santé rouge, il a déjà basculé (le
  script ne revient pas en arrière) : c'est une **limite connue** (§3).

## 3. Limites

- **Docker simulé** : le client Docker est une fonction shell qui vide l'entrée
  standard et répond aux requêtes attendues. Aucun conteneur, aucune image,
  aucun volume réel ; `docker compose`, `pg_dump`, `psql` et `curl` ne sont
  jamais exécutés sur la machine.
- **Pas de PostgreSQL réel** : la base est représentée par `migrated` et par les
  fichiers `before.sql`/`after.sql` construits depuis le journal du dépôt. Le
  contrôle d'historique (`verify-production-ledger.py`) est, lui, exécuté pour de
  vrai avec le Python local.
- **Pas de lien symbolique natif sous Windows** : les liens APK sont créés via le
  bash du dépôt en mode `MSYS=winsymlinks:native`, et le pointeur `current` est un
  fichier lu par `cat`. Le scénario « double déclenchement » vérifie les deux
  activations successives, pas deux processus simultanés.
- **`rollout.sh` réel non exécuté** : il est remplacé par une fixture qui écrit
  l'événement `rollout`, met à jour `current` et échoue sur `FAIL=rollout`. Le
  détail interne de `rollout.sh` (Caddy, conteneurs, `wait_ready`) est couvert
  par `scripts/activation.test.mjs`, pas par ce test.
- **Contrôle de santé rouge** : le script bascule `current` dans `rollout.sh`
  avant de sonder `/api/health`. Le test constate l'arrêt (code non nul, pas de
  persistance, pas de reçu, sauvegarde conservée) mais ne peut pas annuler cette
  bascule : elle est inhérente à l'ordre du script.
- **Double déclenchement** : le script ne déduplique pas deux activations
  successives ; il refait sauvegarde, migration, redémarrage et contrôle. C'est
  la trace observée (2 sauvegardes complètes) ; aucune exclusion mutuelle n'est
  testée ici.
- **Aucun déploiement réel** : le VDS, GitHub et les workflows restent hors
  périmètre. Le test n'ajoute aucune dépendance et ne réinstalle rien.

## 4. Commandes exécutées

```bash
# Dans D:/Codex-Semel/30-aq-maintenance-reprise
git status -sb
# → ## qa/30-aq-maintenance-reprise (arbre propre au départ)

node --test scripts/maintenance-aq.test.mjs
# → 7 tests PASS, 0 échec (25 s)

node --test scripts/activation.test.mjs scripts/maintenance-aq.test.mjs
# → 27 tests, 25 PASS, 2 ignorés (skip Windows), 0 échec (57 s)
```

## 5. Blocages

Aucun blocage technique. Hors de ce lot et sans action de ma part : revue par un
autre développeur, push de la branche, et vérification sur une machine Linux avec
Docker et PostgreSQL réels si une preuve d'exécution réelle est exigée.
