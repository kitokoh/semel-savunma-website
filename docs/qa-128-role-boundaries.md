# Matrice des accès — issue #128

Date : 2026-12-29. Base : main (merge d4e0e2cb). Aucune modification de code.

## Profils testés
- Anonyme : aucune session.
- Client : session utilisateur, rôle `user`.
- Administrateur : session administrateur, rôle `admin`.
- Super administrateur : administrateur dont l’identifiant correspond à `SUPER_ADMIN_ID`.

## Résultats observés (tests existants `server/routers.test.ts`)
| Zone / action | Anonyme | Client | Admin | Super admin |
|---|---|---|---|---|
| Lecture catalogue public | OK | OK | OK | OK |
| Recherche globale | OK | OK | OK (inclut inactifs) | OK (inclut inactifs) |
| Commandes personnelles via `mine` | Refusé | Ses commandes | Ses commandes | Ses commandes |
| Administration (stats, commandes) | Refusé | Refusé | OK | OK |
| Rôles utilisateurs | Refusé | Refusé | Refusé | OK |
| Maintenance / release | Refusé | Refusé | Lecture | Écriture |
| Inventaire (lecture) | Refusé | Selon rôle stock | OK | OK |
| Inventaire (écriture) | Refusé | Selon rôle stock | OK | OK |
| Prix internes / export | Refusé | Refusé | OK | OK |
| Audits catalogue | Refusé | Refusé | OK | OK |

## Révocation
- Le rôle stock est vérifié à nouveau avant chaque mouvement ; un rôle retiré entre deux requêtes bloque l’action.
- Un administrateur perd ses droits d’écriture sensible si `SUPER_ADMIN_ID` ne correspond plus.

## Commandes de vérification
- `./node_modules/.bin/vitest run server/routers` : 70 tests verts.
- `./node_modules/.bin/tsc --noEmit` : OK.

## Blocages
- Aucun test automatisé ne couvre l’interface graphique complète des quatre profils ; la matrice repose sur les procédures tRPC et les tests existants. Recette visuelle à faire manuellement.
