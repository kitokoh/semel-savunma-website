# Terminologie / Qualité dans l’administration

Le bouton **Catalogue → Qualité terminologique** ouvre
`/admin/terminoloji`, réservé à l’administration. Il explique le rôle
du lexique et affiche un contrôle des textes d’interface fournis avec
l’application pour les six langues.

Le turc est la référence des clés. Un texte vide ou absent est compté
comme manquant ; les clés supplémentaires d’une autre langue ne
gonflent pas le total. Il s’agit d’un diagnostic des dictionnaires
compilés, pas d’une mesure de couverture des fiches produits, ni des
textes personnalisés en base.

La page est en lecture seule : pas d’appel au catalogue, de traduction
automatique ni de modification des données. Elle conserve le même
titre dans la barre supérieure que l’élément de navigation actif.

Contrôle :
`pnpm exec vitest run client/src/pages/admin/admin-terminology-coverage.test.ts`
