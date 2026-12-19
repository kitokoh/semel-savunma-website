# Audit global — SEMEL Savunma

**État de l’audit :** 19 décembre 2026 — contrôle du portail actualisé
**Base examinée :** `main` synchronisé au commit `43fd8b2c7bab3066b2fd2dbd1a8e96e37bf3e7b1`.
**Cible web actuelle :** `https://semelsavunma.com.tr`. Le transfert de `.com` n’est pas terminé ; `.com.tr` reste la référence pour le site, les tests et les APK.

## Résumé exécutif

Le dépôt contient déjà une application métier complète : vitrine multilingue, portail client, administration, API, PostgreSQL, stock, deux variantes Flutter, notifications, SEO, sauvegarde et déploiement par release. Le problème principal est la preuve de fonctionnement de bout en bout : un CI vert sur `main` ne signifie pas que la production a été mise à jour, que la sauvegarde quotidienne fonctionne ou que les notifications ont été reçues sur un vrai téléphone.

Une CI post-fusion (`50486531736`) a réussi les tests, la compilation web et les APK stock/client ; le job de déploiement a été ignoré. Le contrôle live dans Chrome confirme que `.com.tr` sert la vitrine et l’admin, mais révèle un écart : l’admin affiche `v2026.12.19-2` / `ef116a17e90e`, tandis que `/api/health` annonce `dev` / `local`. PostgreSQL répond `ok` avec 62 migrations appliquées sur 62 attendues. Le dashboard indique `v2026.12.19-3` disponible. Aucun déploiement n’a été lancé pendant cette vérification. Cette branche ajoute des fiches rapides aux listes et la persistance des métadonnées de release pour les prochains déploiements.

## Architecture et périmètre

| Couche | Emplacement | État observé |
|---|---|---|
| Vitrine et portail web | `client/src` | React/Vite, routage par langue, pages publiques, compte client et administration. |
| API | `server/routers.ts`, `server/db.ts` | Hono + tRPC, validation Zod, procédures publiques, protégées et admin. |
| Données | `drizzle/schema.ts`, `drizzle/migrations/` | PostgreSQL et migrations Drizzle versionnées ; ne pas réinitialiser la base ni rejouer les seeders comme écrasement de contenu. |
| Application mobile | `mobile/` | Un projet Flutter avec deux flavors Android : gestion stock et client. |
| Média | `server/media-service.ts`, `client/src/components/MediaPicker.tsx` | Images et documents déjà utilisés ; la vidéo de catalogue n’est pas raccordée de bout en bout. |
| Prospection assistée | `services/semel_ai/` | Service Python autonome et documenté dans le monorepo ; l’intégration complète dans le menu et les processus de l’admin reste à prouver. |
| Production | `docker-compose.production.yml`, `Caddyfile.production`, `.github/workflows/ci.yml` | VDS Verinox, Caddy/HTTPS, application Docker et PostgreSQL avec volume persistant. |

## État par domaine métier

| Domaine | Fait existant | Reste à vérifier ou réaliser |
|---|---|---|
| Site et langues | Vitrine TR/FR/EN/AR/RU et catalogue localisé ; traductions UK présentes dans plusieurs parties. | Parcours complet de toutes les pages sur téléphone et contrôle des libellés longs. |
| Authentification et rôles | Sessions protégées, rôle admin, super-admin configuré par ID ; procédures admin côté serveur. | Recette par rôle sur production (admin, client, stock, opérateur, lecture seule), y compris interdictions API. |
| Catalogue | Fiches localisées, recherche, catégories, références, images de remplacement ; fiche détaillée et zoom sur vitrine. L’admin production compte 3 564 références. | TR/FR/EN/AR/RU complets selon le compteur de l’admin ; UK affiche 0/3 564. Les champs et le stockage vidéo produit ne sont pas complets. |
| Fiches depuis les listes | Quick view/zoom déjà présent dans commandes admin/client et suivi ; Flutter possède un détail produit. Cette branche ajoute le même accès à Produits, Tarifs, Devis admin et Demandes client. | La présente amélioration doit passer CI et être intégrée à `main`. Tester au navigateur après intégration. |
| Commandes et devis | Demande de devis, historique, proposition de prix, validité, devis groupé, états de commande et emails. Les prix ne sont pas affichés dans le catalogue public. | Recette d’un devis réel de bout en bout, y compris e-mail reçu, lien/acceptation, conversion éventuelle et historique d’audit. |
| Stock mobile | Flavors stock/client, appels d’inventaire, codes de produit et détails présents dans le code. | L’utilisateur a signalé que l’APK installée ne chargeait pas les stocks. Reproduire avec la dernière APK, un compte stock et les journaux API ; confirmer emplacement, mouvements, scans et médias. |
| APK et versions | CI compile les deux APK ; routes de téléchargement protégées ; version/commit de l’admin et dernière release GitHub visibles. Les APK reçoivent leur version/build à la compilation. | Stock non re-testé sur téléphone. L’API health affiche `dev/local` en production ; un correctif de persistance de version est ajouté sur cette branche, à valider avant release. |
| E-mail | L’admin production marque le relais VDS comme connecté et affiche le routage `info@semelsavunma.com.tr` ainsi que `no-reply@semelsavunma.com.tr`. Le fondateur confirme les envois antérieurs, y compris avec des comptes `.com.tr`. Resend est distinct pour le marketing. | En cas de message manquant, examiner l’événement et le statut d’envoi dans l’admin. Aucun nouvel envoi n’a été fait pendant ce contrôle ; SPF/DKIM/DMARC restent à vérifier. |
| WhatsApp et push | Les formulaires et services existent dans le code. | En production, WhatsApp et Firebase affichent « configuration nécessaire » et le bouton de test FCM est désactivé. Terminer l’intégration et constater une réception avant de les déclarer opérationnels. |
| Sauvegardes | `production-backup.yml` est planifié quotidiennement, mais conditionné à `PRODUCTION_BACKUPS_ENABLED=true` et aux secrets SSH. Sauvegarde pré-déploiement dans le workflow release. | Vérifier l’activation GitHub, les fichiers produits, la rétention et surtout un exercice de restauration sur environnement séparé. Aucun dump de production vers GitHub. |
| Migrations et données | Contrôle du journal de migrations en CI ; migration versionnée dans le processus de release et sauvegarde avant déploiement. | Le run CI observé n’a pas déployé. Comparer le journal DB/VDS au dépôt lors d’une recette contrôlée. Les migrations doivent être additives ou avec transition arrière compatible ; jamais de reset/seed destructif. |
| Version et mise en production | Admin affiche la version déployée, le commit et la dernière release publique GitHub. Déploiement réservé à une release explicitement marquée `[deploy-production]` ou au dispatch autorisé sur tag. | Le bouton admin de mise en maintenance et d’application d’une release n’est pas présent dans le tableau de bord observé ; rester sur le déclenchement GitHub explicite jusqu’à une implémentation sécurisée. |
| Facturation et paiement | PDF de commande informatif ; paiement par virement avec justificatif. | Le PDF n’est pas une facture fiscale. Choisir avec le fondateur : export comptable ou prestataire e-Fatura GİB ; confirmer si carte bancaire est hors périmètre. |
| Cookie / avis | Consentement cookies et modération d’avis existent. | Vérifier qu’aucun traceur facultatif ne part avant consentement. Le déclenchement d’une demande d’avis Google doit être testé et rester non intrusif. |
| SEO / présence Google | Sitemap, robots, llms.txt, métadonnées et champ admin de vérification Google présents. | Vérifier en production les routes SEO et la propriété Search Console. Le statut publié/vérifié de la fiche Google Business doit être contrôlé dans le compte autorisé ; ne pas annoncer une validation Google sans preuve visible. |

## Production, domaine et données — éléments vérifiables

- `.com.tr` est le domaine utilisé par le workflow Android et la cible actuelle. Vitrine et admin ouverts dans Chrome le 19 décembre 2026. Le transfert du `.com` est toujours en cours ; ne pas basculer avant confirmation de l’utilisateur.
- Le `.com` est toujours en transfert. Verinox affiche ses serveurs de noms en cours de modification ; ses enregistrements A de zone pointaient `@` et `www` vers `193.111.76.178`. Les enregistrements MX/TXT du courrier existent : ne pas les supprimer pendant la propagation.
- Lors d’une session VDS, la console a affiché le **client** `psql 17.12`. L’image Docker déclarée est `postgres:17-alpine`. Le numéro exact du serveur n’est pas prouvé sans `SELECT version()`.
- La sonde de santé live du 19 décembre affiche 62 migrations appliquées / 62 attendues et `db.status=ok`. Cela ne prouve pas une restauration de sauvegarde.
- La sonde renvoie aussi `version.app=dev` et `version.commit=local`, en désaccord avec la version/commit affichés dans l’admin et la release `.19-3` disponible. L’écart doit être résolu lors d’une release.
- Un historique APK de la VDS montrait les liens `latest.apk` et `latest-client.apk` résolus vers des fichiers de release. Cela ne remplace pas un test actuel des routes protégées.

## Risques prioritaires

1. **Déploiement non prouvé de bout en bout** : le succès CI observé n’a pas lancé le job VDS.
2. **Sauvegarde non prouvée** : le workflow quotidien est conditionnel ; aucune restauration réussie n’est documentée ici.
3. **Stock mobile** : signalement de chargement toujours à reproduire avec un compte magasin et l’APK actuelle.
4. **Push/WhatsApp** : l’admin production les signale non configurés. Le relais e-mail VDS est marqué connecté et le fondateur confirme son fonctionnement antérieur.
5. **Vidéo produit et outils indépendants** : éviter d’exposer des menus/boutons avant que l’API, les médias et les permissions soient raccordés.
6. **Finance** : décision d’entreprise nécessaire pour la facture fiscale et les paiements carte.

## Décisions à obtenir du fondateur

- e-Fatura GİB via un prestataire agréé ou export comptable mensuel ;
- confirmation que le paiement par virement reste le seul moyen accepté en B2B ;
- canal officiel et comptes autorisés pour Google Business / Search Console ;
- politique de rétention et emplacement externe des sauvegardes.

## Conditions de clôture

Voir [`PLAN_EXECUTION.md`](PLAN_EXECUTION.md) et [`RAPPORT_TESTS.md`](RAPPORT_TESTS.md). Une ligne marquée « à vérifier » ne doit pas être reformulée en succès avant preuve du résultat dans l’environnement correspondant.
