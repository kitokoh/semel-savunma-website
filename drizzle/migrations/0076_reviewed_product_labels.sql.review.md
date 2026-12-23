# Revue de la migration 0076

SHA256: f7740a4ba1d8ff3139a2f13fdc3415bda70edd163e41fa9d29184663fc64791e
DATA-SAFETY-REVIEWED: Sept références actives, uniquement si les deux libellés importés correspondent encore. Sauvegarde SQL vérifiée avant migration. Retour ciblé par identifiant depuis cette sauvegarde, uniquement si les deux valeurs sont encore celles écrites par la migration.

Références contrôlées sur le catalogue public le 23 décembre 2026
- 2530123377841
- 5340123233727
- 5340123235165
- 2520123230820
- 2815123355663
- 5365121932361
- A10010

Essai PostgreSQL avec les sept paires publiées, sept lignes inactives et sept lignes éditées. Sept corrections au premier passage, zéro à la reprise.

Avant restauration, restaurer la sauvegarde dans une base isolée. Comparer les identifiants, les codes et les deux noms. Exclure toute fiche inactive ou retouchée. Dans une nouvelle migration transactionnelle, reprendre uniquement name_fr et name_tr des fiches restantes. Contrôler les lignes modifiées avant validation. Ne jamais remplacer la base entière.
