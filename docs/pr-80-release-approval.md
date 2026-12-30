# Lot Q · Contrôle des mises à jour (#80)

Branche `qa/80-release-approval` → `main`
Commit : `b4a6e5df998ca79518152f531893f72a7ff01a5b` (1 commit, non poussé)

## Résumé

Couvre par des tests isolés le bouton de mise à jour de l'administration
(déploiement, maintenance, retour arrière) et ajoute la recette du lot.
Aucun code applicatif, routeur, schéma ni migration n'est modifié.

## Contenu

| Fichier | Rôle |
|---|---|
| `server/release-approval-isolated.test.ts` | 21 tests du service de mise à jour, état et GitHub simulés |
| `client/src/pages/admin/ReleaseControlPanel.test.tsx` | 8 tests de rendu du panneau et de ses boutons |
| `docs/recette-80.md` | Recette : cas couverts, commandes, résultats, limites |

## Cas couverts

- **Double clic** — une seconde demande pendant une opération en vol est refusée
  (`RELEASE_ACTION_IN_PROGRESS`) ; l'opération en cours est signalée ; la
  confirmation doit correspondre exactement au tag publié.
- **Brouillon** — sans version publiée, aucun candidat ; commit non vérifié
  (`no_commit`) et tag hors format (`RELEASE_TAG_INVALID`) refusés.
- **Ancienne version** — `same_as_deployed` et `not_on_main` ne sont jamais
  déployables.
- **Maintenance** — écritures ordinaires bloquées, contrôle des mises à jour et
  interrupteur exemptés, expiration reportée inactive, date passée refusée,
  activation/désactivation enregistrées.
- **Échec de migration** — décision échouée visible, nouvelle demande refusée
  pendant qu'une décision reste ouverte.
- **Retour à la version précédente** — `RELEASE_ALREADY_DEPLOYED` si la révision
  est déjà déployée ; rollback vers la version précédente enregistré avec tag et
  commit ; tag mal formé refusé.
- **Rendu** — panneau vide avant chargement, deux boutons d'action désactivés
  sans confirmation, version non éligible signalée, lecture seule et opération
  en cours bloquent les boutons, six langues sans `undefined`.

## Vérifications

```bash
node node_modules/vitest/vitest.mjs run \
  server/release-approval-isolated.test.ts \
  client/src/pages/admin/ReleaseControlPanel.test.tsx \
  client/src/pages/admin/AdminVersionStatus.test.tsx \
  server/services/release-control.test.ts \
  server/services/github-release.test.ts \
  server/services/maintenance-guard.test.ts
# 6 fichiers / 82 tests passés

node node_modules/vitest/vitest.mjs run
# 164 fichiers / 1298 passés, 2 ignorés, 0 échec

node node_modules/typescript/bin/tsc --noEmit
# aucune erreur

node --test scripts/rollback-compat.test.mjs
# 10 passés
```

## Limites

- GitHub simulé : aucun appel réseau, aucun jeton.
- Pas de PostgreSQL réel : l'index unique partiel
  `production_release_decisions_single_active_idx` n'est pas exercé par un moteur.
- Pas de navigateur : rendu par `renderToStaticMarkup`, le clic réel n'est pas
  cliqué.
- Aucune preuve sur le VDS : ni migration ni rollback réels exécutés.
- Tests lancés avec le binaire vitest d'un autre dossier du dépôt
  (`qa-81`), `node_modules` absent de ce dossier.

## Hors périmètre

Push de la branche, déploiement, lancement de workflow, accès aux données de
production. Refs #80.
