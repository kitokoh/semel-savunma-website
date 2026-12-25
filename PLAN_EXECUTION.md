# Suivi de livraison SEMEL — 21 décembre 2026

## Point de reprise

Production contrôlée sur [le domaine turc](https://semelsavunma.com.tr/api/health), version `v2026.12.21-5`, révision `a47ba22`, 62 migrations sur 62. Le déploiement de `v2026.12.21-8` a été volontairement ignoré après vérification des deux signatures. Relire les valeurs et les [résultats](RAPPORT_TESTS.md) au redémarrage.

| Étape | Preuve obtenue | Suite |
|---|---|---|
| Réconciliation du dépôt | La fusion #71 a produit `ceadb1c`, référence de la répétition Android. | Préserver les modifications de travail et vérifier toute différence entre la version testée et le code à publier. |
| Accès administrateur | Les deux boîtes du VDS ont chargé dans Chrome. Le catalogue a ouvert une fiche puis le zoom. | Vérifier la reprise de session après livraison de #58 et le changement de langue. |
| Restauration | Exercice avec deux dépôts Restic locaux, PostgreSQL 17 et données synthétiques réussi. | Dépôt B2 et plafonds à vérifier, accès de sauvegarde séparé à configurer, essai manuel puis restauration externe contrôlée. La programmation est en pause. |
| Confidentialité et catalogue | Suppression du chargement initial de Google Analytics, accès à la fiche commune depuis le panier et le récapitulatif. | Vérifier le navigateur en production après publication, avec refus puis acceptation. |
| Client Android | Les contrôles de signature, de numéro de version et des métadonnées ont réussi. Les téléchargements anonymes sont refusés. | Contrôler sur téléphone les droits, l’installation et la recherche de mises à jour. |
| Stock | Essai de pagination et de recherche sur 270 soldes de test. | Confirmer pour tous les comptes et appareils la synchronisation complète et l’absence de mouvements non attribués avant la diffusion. Vérifier ensuite l’emplacement, la photo et les mouvements sur téléphone. |
| Notifications | Le courrier VDS et Firebase indiquent une connexion. Aucun appareil inscrit pour le compte de test. | Autoriser les notifications dans Stock et vérifier la réception avec le même compte. Configurer WhatsApp séparément. |
| Prospection | Module de prospection : import Excel, brouillons IA, validation opérateur, envoi, limite quotidienne par campagne ; veille TED pièces détachées de défense. | Le suivi par navigateur ne constitue pas un CRM partagé. Étudier les sources et les permissions avant le raccordement des dossiers et campagnes. |
| Gestion commerciale | Commandes, devis et historique existent. | Poursuivre les contrôles de proforma, signature, fabrication, export et SAV. Décision attendue concernant la facturation fiscale. |

## Mode de reprise

1. Relever la branche, les changements non validés et les opérations GitHub en cours. Si un déploiement est déjà lancé, le suivre sans le relancer.
2. Comparer la révision exacte de la version publique, le tag et le dernier commit vérifié. Ne jamais livrer une ancienne version à cause d’une note datée.
3. Utiliser une release autorisée. Les changements web conservent la paire Android vérifiée. Contrôler les migrations, la sauvegarde avant déploiement, les permissions et la santé après bascule.
4. Consigner chaque résultat dans [le rapport](RAPPORT_TESTS.md), conserver les obstacles externes et avancer sur les tâches indépendantes.
