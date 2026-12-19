# Rapport de vérification

**Date :** 19 décembre 2026
**Commit de base :** `43fd8b2c7bab3066b2fd2dbd1a8e96e37bf3e7b1`
**Branche :** `codex/product-details-all-lists`

| Vérification | Résultat | Portée / limite |
|---|---|---|
| TypeScript `tsc --noEmit` | Réussi | Sources web/API du dépôt local. |
| Vitest | Réussi : 28 fichiers, 377 tests | Tests présents dans le dépôt ; ne remplace pas une recette VDS/appareil. |
| Vite production build | Réussi | 2 018 modules ; avertissement existant sur le chunk principal (875,89 Ko minifié). |
| Bundle serveur | Réussi après autorisation de lecture élargie | `dist/index.js`, 1,5 Mo. Le premier essai était bloqué par l’isolation du dossier parent, pas par une erreur source. |
| Flutter | Réussi : 22 tests | Dépendances récupérées dans le cache de travail ; ne remplace pas une installation sur téléphone. |
| i18n | Réussi : 6 langues, 1 032 clés vérifiées | TR / FR / EN / AR / RU / UK ; le catalogue réel affiche toutefois 0 traduction UK sur 3 564 références. |
| `git diff --check` | Réussi | Aucun espace d’erreur dans le diff. |
| CI post-fusion #50486531736 | Réussi selon historique examiné | Build/tests et APK ; job deploy ignoré, donc aucune preuve de release VDS. |
| Vitrine `.com.tr` | Ouverte en production | La vitrine turque et l’administration sont accessibles dans Chrome. |
| API santé / base `.com.tr` | Réponse live : DB `ok`, 62 appliquées / 62 attendues | L’API annonce toutefois `app=dev`, `commit=local`, en désaccord avec la version visible dans l’admin. |
| Version admin | `v2026.12.19-2`, commit `ef116a17e90e` | Le dashboard annonce `v2026.12.19-3` disponible. Aucun déploiement n’a été lancé. |
| Catalogue admin | 3 564 références | TR/FR/EN/AR/RU affichées complètes ; UK = 0/3 564. Aucune donnée n’a été modifiée. |
| E-mail transactionnel | VDS marqué « connecté » ; destinataire `info@semelsavunma.com.tr` | Le fondateur confirme les envois réussis antérieurs. Aucun message de test n’a été renvoyé pendant cette vérification. Resend marketing reste séparé et non configuré. |
| FCM / WhatsApp | L’admin affiche « configuration nécessaire » ; test FCM désactivé | La réception de push/WhatsApp n’est pas encore démontrée pour cette instance. |
| APK stock/client sur appareils | Non retesté sur téléphone pendant ce passage | Le problème de chargement de stock signalé demeure à reproduire. |
| Sauvegarde/restauration VDS | Non prouvée pendant ce passage | Workflow conditionné par variable/secrets ; exercice de restauration restant. |
| Persistance des versions release | Correctif ajouté dans cette branche | À valider par CI puis par une release `.com.tr` avant de le considérer actif sur VDS. |

## Incident d’environnement de test

`pnpm typecheck` / `pnpm test` ont tenté un contrôle automatique d’installation et se sont arrêtés avec `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`, avant d’exécuter les commandes. Les outils déjà installés ont ensuite été invoqués directement ; aucun répertoire de dépendances n’a été remplacé.

## Points restants

- Aligner la version API de `/api/health` sur la version et le commit admin lors de la prochaine release `.com.tr`.
- Reproduire le chargement mobile du stock avec l’APK la plus récente et un compte autorisé, puis vérifier photo, emplacement et détails.
- Si un e-mail précis manque, vérifier son événement et statut dans l’admin ; le bon fonctionnement antérieur du relais VDS est confirmé par le fondateur.
- Configurer puis vérifier FCM et WhatsApp sur un destinataire de test avant de les annoncer comme opérationnels.
- ID du workflow release/tag et preuve que le job VDS a fini en succès, ou raison explicite d’un déploiement ignoré.
- Résultat de restauration PostgreSQL dans un environnement isolé.
