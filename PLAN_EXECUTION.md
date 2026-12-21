# Suivi de livraison SEMEL — 21 décembre 2026

## Point de reprise

Production contrôlée sur [le domaine turc](https://semelsavunma.com.tr/api/health), version `v2026.12.21-1`, révision `e5a23e6`, base saine, 62 migrations sur 62. Le domaine .com attend toujours la décision de bascule. Toujours relire ces valeurs au redémarrage.

| Étape | Preuve obtenue | Suite |
|---|---|---|
| Réconciliation du dépôt | Les PR #52 et #53 couvraient des changements Mailbox repris dans les fusions suivantes. Les PR #58 et #59 ont rejoint main, CI verte sur `5d3b196`. | Conserver le travail local non publié. Comparer main et la production avant de choisir un tag inédit. |
| Accès administrateur | Les deux boîtes du VDS ont chargé dans Chrome. Le catalogue a ouvert une fiche puis le zoom. | Vérifier la reprise de session après livraison de #58 et le changement de langue. |
| Restauration | Exercice avec deux dépôts Restic locaux, PostgreSQL 17 et données synthétiques réussi. | Dépôt B2 et plafonds à vérifier, accès de sauvegarde séparé à configurer, essai manuel puis restauration externe contrôlée. La programmation est en pause. |
| Confidentialité et catalogue | Suppression du chargement initial de Google Analytics, accès à la fiche commune depuis le panier et le récapitulatif. | Vérifier le navigateur en production après publication, avec refus puis acceptation. |
| Client Android | Le raccourci client mène à la page authentifiée. Le dernier déploiement web a conservé les APK de `76c8da5`. | Vérifier le téléchargement avec chaque rôle et l’installation sur un téléphone. Vérifier la continuité de signature avant remplacement des APK. |
| Stock | Le solde liste les mouvements déjà enregistrés. Le catalogue liste les références actives. | Tester compte opérateur, filtre de référence, localisation, premier mouvement, photo et scan. Vérifier la navigation au-delà des 200 soldes. |
| Notifications | Le courrier VDS est connecté. FCM et WhatsApp sont à configurer dans l’administration. | Confirmer une réception sur chaque canal autorisé. |
| Prospection | La PR #59 fournit une veille agricole civile manuelle. | Le suivi par navigateur ne constitue pas un CRM partagé. Étudier les sources et les permissions avant le raccordement des dossiers et campagnes. |
| Gestion commerciale | Commandes, devis et historique existent. | Poursuivre les contrôles de proforma, signature, fabrication, export et SAV. Décision attendue concernant la facturation fiscale. |

## Mode de reprise

1. Relever la branche, les changements non validés et les opérations GitHub en cours. Si un déploiement est déjà lancé, le suivre sans le relancer.
2. Comparer la révision exacte de la version publique, le tag et le dernier commit vérifié. Ne jamais livrer une ancienne version à cause d’une note datée.
3. Utiliser une release autorisée. Les changements web conservent la paire Android vérifiée. Contrôler les migrations, la sauvegarde avant déploiement, les permissions et la santé après bascule.
4. Consigner chaque résultat dans [le rapport](RAPPORT_TESTS.md), conserver les obstacles externes et avancer sur les tâches indépendantes.
