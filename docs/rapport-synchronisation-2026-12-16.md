# Rapport de synchronisation — monorepo SEMEL

Date : 16 décembre 2026 · Dépôt local : `C:\Users\hp\semel-savunma-website`
Mission : synchroniser, consolider et sécuriser le code existant. Aucune fonctionnalité nouvelle, hormis le déplacement demandé des « modes de connexion » vers « Intégrations ».

---

## 1. Audit initial

| Élément | Constat |
|---|---|
| Dépôt distant | `https://github.com/kitokoh/semel-savunma-website.git` (`origin`) |
| Branche principale | `main` (suivie par `origin/main`, défaut du dépôt) |
| État de `main` avant mission | `1df93c1`, **21 commits de retard** sur `origin/main`, **0 commit local non publié** |
| Branches locales | `main`, `codex/canonical-com-tr` (worktree Codex), `codex/release-gated-deploy` (worktree Codex) |
| Branches distantes | `main`, `feature/semel-ai-pilot`, `feature/semel-ai-local-pilot` (+ 2 branches `codex/*` supprimées côté GitHub, fusionnées via PR #24 et #25) |
| Modifications non commitées | 16 fichiers suivis modifiés + ~30 fichiers non suivis (blog, catalogue/terminologie, scripts, journaux `.txt`) |
| Sauvegarde | `C:\Users\hp\semel-savunma-website-backup-20261216-111128\` — bundle complet du dépôt (`semel-repo.bundle`), `worktree-uncommitted.patch`, `untracked.tar`, `status.txt` |

## 2. Synchronisation

- `git fetch --all --prune` : 2 branches `codex/*` disparues côté distant, 2 nouvelles branches `feature/*`, 2 tags (`v2026.12.15-1`, `v2026.12.16-1`).
- Comparaison des historiques : `main` local **strictement en retard** (21/0). Aucun commit local à publier, donc **aucun push nécessaire** : un `--ff-only` suffit, sans réécriture ni fusion.
- État local mis de côté (`git stash push -u`, entrée conservée), `main` avancé en **fast-forward** vers `origin/main` (`31fb7c9`), puis état local réappliqué.
- Conflits sur 5 fichiers, tous résolus sans perte :
  - `README.md` — texte fusionné (release GitHub **et** workflow décrit, mention `.com.tr` conservée).
  - `docs/architecture/deployment.md` — paragraphe `.com.tr` conservé + précision `drizzle-kit migrate` en TCP.
  - `drizzle/migrations/meta/_journal.json` — journal **reconstruit** : `0052_blog` (idx 54, horodatage distant) puis `0053_catalogue_terminologie` (idx 55) ; anciens horodatages (`1796722609132`, `1799300000000`) restaurés.
  - `drizzle/schema.ts` — marqueurs déjà résolus : tables blog (distantes) + tables de terminologie (locales) coexistent.
  - `server/seo.ts` — codes de vérification Google/Bing (distants) conservés.
- Branches distantes examinées :
  - `feature/semel-ai-pilot` et `feature/semel-ai-local-pilot` : services Python isolés (`services/semel_ai/`), **sans rapport avec les applications du monorepo**, non fusionnés (PR #23 encore ouverte pour l'une). À décider par vous.
  - `codex/*` : déjà fusionnées par PR #24 et #25 — rien à récupérer.

## 3. Organisation

- Arborescence conservée : `client/`, `server/`, `shared/`, `drizzle/`, `scripts/`, `mobile/`, `docs/`. Aucun sous-dépôt Git créé, aucune branche créée.
- `ai-outreach-engine/` **n'existe ni localement, ni sur `origin/main`, ni sur les branches distantes** : rien à déplacer ni à fusionner. Si ce dossier doit exister, il reste à le fournir.
- Les deux branches locales `codex/*` restent en place : elles sont **utilisées par des worktrees Codex** (`C:\Users\hp\.codex\worktrees\…`) — suppression à faire depuis Codex, avec votre accord.
- Modification demandée : les **modes de connexion** (fournisseurs OAuth) quittent l'entrée de menu admin séparée et deviennent un **onglet de la page Intégrations** (`/admin/integrations`). L'ancienne adresse `/admin/connexions` reste valide et redirige. Les libellés sont traduits dans les six langues.

## 4. Prévention des régressions

| Contrôle | Résultat |
|---|---|
| Sauvegarde complète avant toute opération | ✔ bundle + patch + archive des fichiers non suivis |
| Revue des différences avant fusion | ✔ 39 fichiers distants examinés, aucun commit local à écraser |
| `tsc --noEmit` | ✔ aucune erreur |
| `vitest run` | ✔ **20 fichiers, 238 tests passés** |
| `check-migrations.mjs` | ✔ 55 migrations, chacune référencée une seule fois |
| `check-i18n.mjs` | ✔ 6 langues complètes, aucune clé manquante |
| `vite build` (site) | ✔ compilé |
| `build-server.mjs` (API) | ✔ compilé (`dist/index.js`) |
| Déclenchement automatique du déploiement | ✔ **aucun** : le déploiement exige un release GitHub explicite (PR #24) ; aucun tag ni release créé |

## 5. Restrictions respectées

Aucun `push --force`, aucune suppression de branche, aucun écrasement de code, aucun secret publié (`.env` ignoré ; seuls `.env.example` / `.env.production.example` sont suivis), aucun développement fonctionnel hors mission, aucune action sur le serveur de production.

## 6. Tableau récapitulatif

| Élément | Résultat |
|---|---|
| Commits locaux non publiés | **Aucun** — rien à publier ; `main` avancé de 21 commits en fast-forward |
| Branches distantes | 2 `codex/*` déjà fusionnées (rien à faire) · 2 `feature/semel-ai-*` analysées, **non fusionnées** (services isolés, hors périmètre) |
| Conflits | 5 fichiers, **tous résolus** (journal de migrations reconstruit et vérifié) |
| Tests | 238 tests / 20 fichiers **passés** ; typecheck, i18n, migrations et compilations **verts** |
| Dépôt local et distant | **Synchronisés** : `main` = `origin/main` (`31fb7c9`), 0 commit d'écart |
| Risques résiduels | Voir ci-dessous |

## 7. Publication (mise à jour du 16 décembre, 11 h 40)

Modifications locales commitées par thème puis poussées sur `origin/main` (push normal, sans `--force`) :

| Commit | Thème |
|---|---|
| `f16d62e` | Synchronisation : README, guide de déploiement, `server/seo.ts`, journal de migrations |
| `353e9e7` | Terminologie multilingue du catalogue (moteur, lexique, migration 0053, scripts) |
| `c14211d` | Contenu éditorial du blog (six langues) et outils de fusion NSN |
| `a5ffe21` | Modes de connexion client regroupés dans la page Intégrations |
| `6cfc299` | Journal Drizzle : horodatages historiques restaurés (exigence de la CI) |
| `c828e71` | Vocabulaire de base pour la traduction mot à mot du catalogue |

- `main` local = `origin/main` = `c828e71`, **0 commit d'écart**.
- CI GitHub Actions (run `49755119224`) : **succès** — `build-and-test` ✔, `detect-apk-changes` ✔, compilation APK Android ✔.
- **Aucun déploiement** : le job « Déployer sur le VDS Verinox » est *skipped*, aucun tag ni release créé. La production reste sur la release `v2026.12.16-1`.
- Deux allers-retours ont été nécessaires : la CI a refusé un journal de migrations réécrit (deux horodatages historiques), corrigé au commit `6cfc299`.
- Fichiers volontairement **non publiés** (journaux de travail) : `.devlog.txt`, `.hors-lexique.json`, `.hors-lexique-mots.json`, `rapport-terminologie.html`.

## 8. Risques résiduels et points à décider

1. **Publication faite, production inchangée** : les commits sont sur GitHub, mais rien n'est déployé. Pour publier en production, il faut créer un release GitHub autorisé (`[deploy-production]`) — décision à prendre après essai des migrations 0052 et 0053 sur une base de recette.
2. **Migration `0053_catalogue_terminologie`** : SQL local neuf, jamais exécuté. Il doit être appliqué en même temps que le code qui l'utilise ; à tester sur une base de recette avant toute production.
3. **Fichiers non suivis à trier** : journaux de travail (`.devlog.txt`, `.frtr.txt`, `.libelles.txt`, `.manquants.txt`, `.noms.txt`, `.page.html`) — à supprimer ou ignorer, pas à committer.
4. **Branches `codex/*` locales** : orphelines côté GitHub mais attachées à des worktrees Codex ; nettoyage à faire depuis Codex.
5. **PR #23** (`feature/semel-ai-local-pilot`) toujours ouverte : décision de fusion ou de fermeture à prendre.
6. **`ai-outreach-engine/`** introuvable : le projet n'est pas dans ce dépôt.
