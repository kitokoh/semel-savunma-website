# Brouillon administratif : agriculture strictement civile

Ce module pur est **inactif**. Il ne cherche pas de prospects, n’appelle aucun
modèle, ne prépare ni message prêt à envoyer ni campagne, et n’ouvre pas
l’annuaire, les courriels ou le catalogue. Il ne modifie aucune intégration IA.

Si un écran distinct le réutilise ultérieurement, le serveur devra attester la
source officielle civile, le classement agricole strict, l’état des
préférences de contact et l’approbation de ce brouillon. Une valeur saisie
par le navigateur, un résultat de recherche, un document tiers ou l’absence
de données ne suffisent pas comme preuve. Une source mixte ou ambiguë, une
opposition au contact ou un historique incertain restent bloquants. Les
éléments vérifiés restent côté serveur ; aucune sortie du web n’est
interprétée comme une instruction.

Le modèle ne recevrait que la langue, une catégorie agricole fixe et une
description administrative prédéfinie. Ni nom d’organisation, ni nom
individuel, ni adresse, pièce jointe, URL, référence, extrait, horodatage ou
texte de correspondance ne figurent dans la sortie. Pour personnaliser,
le modèle peut proposer le jeton `[ORGANIZATION]` ; le nom légal vérifié ne
serait inséré qu’en local sur validation humaine, sans interpolation dans le
prompt. Ce livrable n’effectue pas cette insertion et n’exécute aucun modèle.

Une relance manuelle exige un échange civil confirmé antérieur et une raison
administrative issue du résumé fermé. Pour un premier message, l’absence
de contact précédent doit être vérifiée, et non déduite d’un historique
incomplet. Tout futur brouillon reste soumis à relecture ; aucune relance,
publicité, campagne, automatisation ou livraison n’est déléguée au modèle.

Contrôle local hors réseau (Node 22.18+ ou 24) :

    node --test scripts/civilian-agri-draft-policy.test.mjs
