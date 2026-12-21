# Rapport de vérification SEMEL

## 21 décembre 2026 · contrôles de la mi-journée

| Contrôle | Résultat et limite |
|---|---|
| [Déploiement du site](https://github.com/kitokoh/semel-savunma-website/actions/runs/50757780015) | Version `v2026.12.21-5`, commit `a47ba22`. L’API confirme 62 migrations sur 62. La paire Android existante est conservée. |
| [CI de main](https://github.com/kitokoh/semel-savunma-website/actions/runs/50769558268) et [répétition signée](https://github.com/kitokoh/semel-savunma-website/actions/runs/50769638468) | `v2026.12.21-8` à `ceadb1c`. 636 tests web et API, 24 Flutter, 19 contrôles de publication et 5 tests des métadonnées. Configurations Firebase vérifiées. Les deux signatures de la compilation 238 ont été vérifiées. Aucun déploiement. |
| Accès sans session | Réponse 200 sur les pages web de la vitrine et le cadre de l’administration. Réponse 401 sur les trois routes de téléchargement. Les pages HTML ne démontrent pas l’accès aux données protégées. |
| Firebase | Connexion confirmée après rechargement. Le test signale qu’aucun appareil n’est inscrit pour ce compte. Aucune réception démontrée. |
| Contact et indexation | Le site en place indiquait encore l’ancienne adresse sur la page Contact et dans `llms.txt`. En local, contrôle TypeScript et 94 tests ciblés réussis, dont le rendu des coordonnées en six langues. Six PDF générés en mémoire avec données fictives ont conservé le contact client et affiché la nouvelle adresse publique. Revérifier en ligne après diffusion. |

Les nombres correspondent à des révisions précises. Les tests ciblés ne sont pas à ajouter à ceux de la répétition signée.

## 21 décembre 2026 · premier passage

| Contrôle | Résultat et limite |
|---|---|
| [Déploiement de la version 1 du 21 décembre](https://github.com/kitokoh/semel-savunma-website/actions/runs/50724793649) | Compilation web et déploiement réussis. Android conservé après vérification de la paire issue de `76c8da5`. |
| [API en production](https://semelsavunma.com.tr/api/health) | `v2026.12.21-1` à `e5a23e64344690f5a69525a26b008019d95a267e`, 62 migrations sur 62 attendues. |
| [Transport e-mail](https://github.com/kitokoh/semel-savunma-website/actions/runs/50738713740) | MX de priorité 10. IMAPS NOOP OK, STARTTLS 220, deux destinataires acceptés, adresse inconnue et relais tiers refusés. Aucune commande DATA envoyée. |
| Chrome sur .com.tr | Listes info et contact chargées dans Mailbox. Une fiche de la liste Produits a ouvert le zoom, bouton + actif et retour à la fiche. Commandes d’ouverture présentes dans les tarifs et les devis. |
| [CI #58](https://github.com/kitokoh/semel-savunma-website/actions/runs/50738179176) et [CI #59](https://github.com/kitokoh/semel-savunma-website/actions/runs/50738829214) | Deux contrôles main réussis. Sur ce poste, 7 tests ciblés session et demandes, 42 tests de messagerie et 16 tests sur consentement, navigation et APK ont réussi. |
| Restauration | `scripts/test-backup-restore-local.sh` exécuté sans réseau avec PostgreSQL 17 et Restic dans Docker. Deux dépôts vérifiés, instantané commun conservé malgré une écriture concurrente et restauration dans une autre base. Données de test exclusivement. Le premier essai en CRLF a échoué, la copie LF a réussi. |
| Sauvegarde externe | L’administration indique « Programmation en pause ». Le serveur doit valider les dépôts et plafonds. La variable de planification et la clé SSH dédiée ne figurent pas dans les paramètres GitHub contrôlés. |
| Firebase et WhatsApp | État « À configurer » constaté en production. Aucun test de réception sur téléphone. |
| Vérification mobile | L’installation, la caméra et les mouvements sur un téléphone physique restent à vérifier. |

Le premier passage complet du lot web a réussi sur 66 fichiers, soit 578 tests. Vérifier la CI sur le commit fusionné pour le résultat final, y compris les changements intégrés entre-temps.

## Historique du 19 décembre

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
| CI PR #41 · run `50493208736` | Réussi | Build/tests, contrôle du script de version et compilation des deux APK ; job VDS ignoré car c’était une PR. |
| CI sur `main` · run `50494050291` | Réussi | Déclenché après fusion de la PR #41 ; valide `d4401af6a2ca3fbcce30eb6c2ab72b1b63965b73`. |
| Vitrine `.com.tr` | Ouverte en production | La vitrine turque et l’administration sont accessibles dans Chrome. |
| API santé / base `.com.tr` | Réponse live : DB `ok`, 62 appliquées / 62 attendues | L’API annonce toutefois `app=dev`, `commit=local`, en désaccord avec la version visible dans l’admin. |
| Version admin | `v2026.12.19-2`, commit `ef116a17e90e` | Le dashboard annonce `v2026.12.19-3` disponible. Aucun déploiement n’a été lancé. |
| Catalogue admin | 3 564 références | TR/FR/EN/AR/RU affichées complètes ; UK = 0/3 564. Aucune donnée n’a été modifiée. |
| E-mail transactionnel | VDS marqué « connecté » ; destinataire `info@semelsavunma.com.tr` | Le fondateur confirme les envois réussis antérieurs. Aucun message de test n’a été renvoyé pendant cette vérification. Resend marketing reste séparé et non configuré. |
| FCM / WhatsApp | L’admin affiche « configuration nécessaire » ; test FCM désactivé | La réception de push/WhatsApp n’est pas encore démontrée pour cette instance. |
| APK stock/client sur appareils | Non retesté sur téléphone pendant ce passage | Le problème de chargement de stock signalé demeure à reproduire. |
| Sauvegarde/restauration VDS | Non prouvée pendant ce passage | Workflow conditionné par variable/secrets ; exercice de restauration restant. |
| Persistance des versions release | Contrôle CI réussi dans le run `50493208736` | Le changement est fusionné dans `main`; il deviendra actif sur VDS à la prochaine release `.com.tr`. |

## Incident d’environnement de test

`pnpm typecheck` / `pnpm test` ont tenté un contrôle automatique d’installation et se sont arrêtés avec `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`, avant d’exécuter les commandes. Les outils déjà installés ont ensuite été invoqués directement ; aucun répertoire de dépendances n’a été remplacé.
