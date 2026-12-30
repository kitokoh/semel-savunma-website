# Recette #80 — Lot Q · Contrôle des mises à jour

Branche locale : `qa/80-release-approval` — aucun commit poussé, aucun déploiement,
aucun workflow GitHub lancé, aucune donnée de production consultée.

## Résultat en une ligne

Le bouton de mise à jour et le retour à la version précédente sont couverts par
des tests isolés : 21 tests de service (`server/release-approval-isolated.test.ts`)
et 8 tests de rendu du panneau (`client/src/pages/admin/ReleaseControlPanel.test.tsx`).
La suite complète passe : **164 fichiers, 1298 tests passés, 2 ignorés, 0 échec**.

## Fichiers du lot

| Fichier | Rôle |
|---|---|
| `server/release-approval-isolated.test.ts` | Tests isolés du service de mise à jour (état simulé, GitHub simulé). |
| `client/src/pages/admin/ReleaseControlPanel.test.tsx` | Rendu du bouton de mise à jour dans ses états réels. |
| `docs/recette-80.md` | Cette recette. |

Aucun code applicatif, routeur, schéma ni migration n'a été modifié.

## Ce qui est vérifié

| Cas | Ce que le test constate | Test |
|---|---|---|
| **Double clic** | Une seconde demande pendant qu'une opération est en vol est refusée (`RELEASE_ACTION_IN_PROGRESS`) ; l'opération en cours est signalée au chargement du panneau ; la confirmation doit correspondre exactement au tag publié. | `server/release-approval-isolated.test.ts` |
| **Brouillon** | Sans version publiée, aucun candidat n'est proposé ; un tag dont le commit n'est pas vérifié est refusé (`no_commit`) ; un tag hors format est refusé à la demande explicite (`RELEASE_TAG_INVALID`). | idem |
| **Ancienne version** | Un tag déjà déployé (`same_as_deployed`) ou un commit absent de `main` (`not_on_main`) n'est jamais déployable. | idem |
| **Maintenance** | Les écritures ordinaires sont bloquées (`MAINTENANCE: …`) pendant que le contrôle des mises à jour et l'interrupteur restent accessibles ; une maintenance expirée est reportée inactive ; une fin dans le passé est refusée ; activation et désactivation sont enregistrées. | idem |
| **Échec de migration** | Une décision échouée reste visible ; une nouvelle demande est refusée pendant qu'une décision est ouverte, puis acceptée une fois la décision terminée. | idem |
| **Retour à la version précédente** | Un retour vers la révision déjà déployée est refusé (`RELEASE_ALREADY_DEPLOYED`) ; un retour vers la version précédente est enregistré avec son tag et son commit ; un tag de retour mal formé est refusé. | idem |
| **Rendu du bouton** | Panneau vide tant que le statut n'est pas chargé ; deux boutons d'action désactivés sans confirmation ; version non éligible signalée ; opération en cours et lecture seule bloquent les boutons ; six langues sans `undefined`. | `client/src/pages/admin/ReleaseControlPanel.test.tsx` |

## Commandes exécutées

```bash
# Dans D:/Codex-Semel/qa-80-release-approval
node node_modules/vitest/vitest.mjs run \
  server/release-approval-isolated.test.ts \
  client/src/pages/admin/ReleaseControlPanel.test.tsx \
  client/src/pages/admin/AdminVersionStatus.test.tsx \
  server/services/release-control.test.ts \
  server/services/github-release.test.ts \
  server/services/maintenance-guard.test.ts
# → 6 fichiers / 82 tests PASS

node node_modules/vitest/vitest.mjs run
# → 164 fichiers / 1298 PASS, 2 skipped (1300)

node node_modules/typescript/bin/tsc --noEmit
# → aucune erreur

node --test scripts/rollback-compat.test.mjs
# → 10 tests PASS (règles expand/contract et rapprochement)
```

## Limites

- **GitHub simulé** : `getLatestRelease` et `getMainRevision` sont remplacés par
  des valeurs en mémoire. Aucun appel à l'API GitHub, aucun jeton, aucun
  téléchargement de release. Les tests `github-release.test.ts` couvrent le
  parsing réel des réponses (fetch simulé).
- **Pas de PostgreSQL réel** : la base est simulée en mémoire. L'index unique
  partiel `production_release_decisions_single_active_idx` (une seule décision
  `requested`/`running` à la fois) n'est donc pas exercé par un vrai moteur ;
  le service le traduit en `RELEASE_ACTION_IN_PROGRESS` quand la base renvoie
  une erreur d'unicité.
- **Pas de navigateur** : le panneau est rendu par `renderToStaticMarkup` (pas
  de DOM, pas de clic réel). Le comportement au clic est couvert par les tests
  de service ; l'enchaînement `onClick → mutate` n'est pas cliqué dans un
  navigateur.
- **Pas de test de charge** : deux appels simultanés au service enregistrent
  deux décisions ; seule la contrainte d'unicité de la base empêche le doublon.
- **`node_modules` absent du dossier de travail** : les tests ont été lancés
  avec le binaire vitest d'un autre dossier du même dépôt (`qa-81`), via une
  jonction locale non suivie par Git. Rien n'a été installé dans le dépôt.
- **Aucun workflow lancé** : le déploiement réel, la migration réelle et le
  retour arrière réel sur le VDS restent hors périmètre de cette recette.

## Blocages

Aucun blocage technique. Restent à faire, hors de ce lot et sans action de ma
part : la revue par un autre développeur, le push de la branche et la
vérification sur une base de test autorisée si une preuve PostgreSQL réelle est
exigée.
