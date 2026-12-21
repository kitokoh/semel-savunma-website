| Média | `server/media-service.ts`, `GalleryFiles.tsx`, `ProductDetail.tsx`, `mobile/lib/catalog.dart` | Import de photos et de vidéos MP4, lecteurs web et mobile. Vérifier le cycle de création avec caméra sur téléphone. |

**Contrôle du 21 décembre 2026** sur le [site .com.tr](https://semelsavunma.com.tr/fr). La release `v2026.12.21-1` et l’API concordaient à `e5a23e6`. Depuis, les PR #58 et #59 ont été intégrées à main. Le lancement se décide par release. Les [preuves et limites](RAPPORT_TESTS.md) sont datées par contrôle.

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
| Catalogue | Fiches localisées, recherche, catégories, références, images de remplacement ; fiche détaillée et zoom sur vitrine. L’admin production compte 3 564 références. | TR/FR/EN/AR/RU complets selon le compteur de l’admin ; UK affiche 0/3 564. Les vidéos MP4 du dossier produit sont prises en charge. Vérifier l’import sur appareil. |
| Fiches depuis les listes | Quick view/zoom présent dans commandes admin/client et suivi ; PR #41 ajoute le même accès à Produits, Tarifs, Devis admin et Demandes client. Elle est fusionnée et la CI est verte. | Vérifier les quatre interactions en production après la release `.com.tr`. |
| Commandes et devis | Demande de devis, historique, proposition de prix, validité, devis groupé, états de commande et emails. Les prix ne sont pas affichés dans le catalogue public. | Recette d’un devis réel de bout en bout, y compris e-mail reçu, lien/acceptation, conversion éventuelle et historique d’audit. |
| Stock mobile | Flavors stock/client, appels d’inventaire, codes de produit et détails présents dans le code. | L’utilisateur a signalé que l’APK installée ne chargeait pas les stocks. Reproduire avec la dernière APK, un compte stock et les journaux API ; confirmer emplacement, mouvements, scans et médias. |
| APK et versions | CI compile les deux APK ; routes de téléchargement protégées ; version/commit de l’admin et dernière release GitHub visibles. Les APK reçoivent leur version/build à la compilation. | La version API correspond au tag. L'installation Android reste à tester sur un appareil. |
| E-mail | L’admin production marque le relais VDS comme connecté et affiche le routage `info@semelsavunma.com.tr` ainsi que `no-reply@semelsavunma.com.tr`. Le fondateur confirme les envois antérieurs avec les adresses `.com.tr`. | `/admin/emails` affiche des modèles, pas une boîte. Les adresses et paramètres IMAP figurent dans [`docs/acces-messagerie.md`](docs/acces-messagerie.md). Les deux boîtes ont chargé dans le webmail intégré à /fr/admin/mailbox. |
| WhatsApp et push | Les formulaires et services existent dans le code. | En production, WhatsApp et Firebase affichent « configuration nécessaire » et le bouton de test FCM est désactivé. Terminer l’intégration et constater une réception avant de les déclarer opérationnels. |
| Sauvegardes | `production-backup.yml` est planifié quotidiennement, mais conditionné à `PRODUCTION_BACKUPS_ENABLED=true` et aux secrets SSH. Sauvegarde pré-déploiement dans le workflow release. | En pause. L’exercice sur données fictives a réussi. Reste à configurer une copie externe et à en prouver la restauration. Aucun dump de production vers GitHub. |
| Migrations et données | Contrôle du journal de migrations en CI ; migration versionnée dans le processus de release et sauvegarde avant déploiement. | Le workflow de release 50724793649 a déployé la révision attendue. Comparer le journal DB/VDS au dépôt lors d’une recette contrôlée. Les migrations doivent être additives ou avec transition arrière compatible ; jamais de reset/seed destructif. |
| Version et mise en production | Admin affiche la version déployée, le commit et la dernière release publique GitHub. Déploiement réservé à une release explicitement marquée `[deploy-production]` ou au dispatch autorisé sur tag. | Le bouton admin de mise en maintenance et d’application d’une release n’est pas présent dans le tableau de bord observé ; rester sur le déclenchement GitHub explicite jusqu’à une implémentation sécurisée. |
| Facturation et paiement | PDF de commande informatif ; paiement par virement avec justificatif. | Le PDF n’est pas une facture fiscale. Choisir avec le fondateur : export comptable ou prestataire e-Fatura GİB ; confirmer si carte bancaire est hors périmètre. |
| CRM et conversion prospect→client | Un service de prospection Python existe dans `services/semel_ai/` ; les listes client/commande sont présentes. | Ne pas créer un second CRM. Cartographier les modèles et outils existants, puis relier prospects, campagnes, historique commercial et clients sans doublons. Campagnes groupées soumises à validation humaine et désinscription. |
| Signature / production / export | Les commandes et propositions de prix sont présentes. | L’audit n’a pas prouvé une signature conservée et horodatée, les commandes mixtes disponible/à produire, les étapes de contrôle qualité ni la génération complète des documents d’export. Examiner l’existant avant d’ajouter des modules. |
| SAV / messagerie entrante | Les boîtes professionnelles sont accessibles par IMAP selon la documentation serveur ; les demandes client existent partiellement selon l’interface. | Les dossiers entrants ont été vérifiés. Confirmer les liaisons avec le client, les commandes, les pièces jointes et les responsables SAV. |
| Qualité / intégrations Google et LinkedIn | Panneau d’intégrations et paramètres SEO existent. | Auditer la fonction réelle de « terminologie qualité », les autorisations OAuth/API et le statut Google Business/Search Console. Ne pas afficher une intégration comme active sans test observable. |
| Cookie / avis | Consentement cookies et modération d’avis existent. | Vérifier qu’aucun traceur facultatif ne part avant consentement. Le déclenchement d’une demande d’avis Google doit être testé et rester non intrusif. |
| SEO / présence Google | Sitemap, robots, llms.txt, métadonnées et champ admin de vérification Google présents. | Vérifier en production les routes SEO et la propriété Search Console. Le statut publié/vérifié de la fiche Google Business doit être contrôlé dans le compte autorisé ; ne pas annoncer une validation Google sans preuve visible. |

## Production et sauvegarde

La sonde indiquait 62 migrations sur 62. Le client psql du VDS affichait 17.12. La restauration locale de PostgreSQL 17 et Restic a réussi sur données synthétiques. Les boîtes aux lettres doivent être sauvegardées séparément.

## Décisions à obtenir du fondateur

- e-Fatura GİB via un prestataire agréé ou export comptable mensuel ;
- confirmation que le paiement par virement reste le seul moyen accepté en B2B ;
- état de la validation Google Business du compte Africa Novatech déjà autorisé et de la propriété Search Console ;
- politique de rétention et emplacement externe des sauvegardes.

## Conditions de clôture

Voir [`PLAN_EXECUTION.md`](PLAN_EXECUTION.md) et [`RAPPORT_TESTS.md`](RAPPORT_TESTS.md). Une ligne marquée « à vérifier » ne doit pas être reformulée en succès avant preuve du résultat dans l’environnement correspondant.

## Couverture de la mission principale jointe

Le document « MISSION PRINCIPALE CODEX — AUDIT, REFONTE ET FINALISATION » a été relu. Il confirme les axes déjà suivis ci-dessus : administration, catalogue, devis, stock, langues, mobiles, notifications et sécurité. Il ajoute notamment une prospection intégrée au CRM, les campagnes avec consentement/désinscription, la signature d’offres, les workflows production/export, le SAV et la messagerie entrante dans l’admin. Ces éléments restent des critères de mission, pas des fonctionnalités que l’on peut déduire du seul dépôt compilé. Ils doivent être audités puis marqués terminés uniquement après preuve d’un parcours réel.
