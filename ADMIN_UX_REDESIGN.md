# Administration — audit UX et direction de refonte

## État existant

L’admin dispose d’une navigation organisée en quatre groupes (vue générale, catalogue, contenu, système), d’une sidebar responsive, de pages dédiées pour devis, commandes, références, prix, médias, utilisateurs, historique, intégrations, e-mails et sauvegarde. Le tableau de bord affiche déjà version déployée, SHA court, dernière release connue, liens GitHub, et les deux téléchargements APK.

## Principes de refonte

1. Garder les quatre groupes et réduire la navigation visible aux tâches réellement disponibles pour le rôle.
2. Donner à chaque page un titre, une phrase de contexte, une action principale et des filtres cohérents.
3. Préférer des tables denses mais lisibles : en-tête fixe, état vide utile, erreurs avec réessai, commandes clavier et colonnes adaptées au mobile.
4. Rendre les références produit interactives partout où elles apparaissent ; ouvrir la fiche et le zoom sans perdre le contexte. Cette branche commence ce travail pour quatre listes.
5. Uniformiser confirmation, chargement, succès/échec et désactivation pendant une mutation ; ne pas simuler un succès.
6. Montrer les statuts de configuration des e-mails, WhatsApp, FCM, sauvegardes et releases ; distinguer « configuré » de « testé reçu ».
7. Séparer les actions de consultation des actions sensibles (rôles, effacement de secret, envoi groupé, release).

## Éléments manquants ou à vérifier

- Pas de commande admin constatée qui active le mode maintenance et déclenche une release ; le tableau de bord fournit aujourd’hui les liens GitHub.
- Le statut d’un connecteur n’atteste pas à lui seul la livraison d’un e-mail ou d’un push.
- Certaines pages restent longues et ont des tableaux spécialisés ; réviser l’ensemble sur vrais comptes et formats téléphone avant toute grande réorganisation.
- Ajouter des fiches rapides produits dans Produits, Tarifs, Devis admin et Demandes client (modification en cours sur cette branche).

## Validation UX

Recette clavier, lecteur d’écran, FR/TR/EN/AR, écran étroit, contenu vide/erreur et rôle non admin. Mesurer la possibilité de terminer une tâche métier sans quitter la page et sans exposer le prix au client avant l’envoi du devis.
