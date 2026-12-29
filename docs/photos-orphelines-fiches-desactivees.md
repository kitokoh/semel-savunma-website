# Photos sur fiches désactivées — 26 décembre 2026

Relevé lu sur la base locale `127.0.0.1:5433/messavunma`.

## Constat

| Mesure | Valeur |
|---|---:|
| Fiches inactives (`active = false`) | 40 |
| Fiches inactives **avec une `image_key`** | **40** |
| Clés d'image distinctes | 40 |
| Fichiers présents sur le disque | 40 / 40 |
| Fichiers absents | 0 |

Les 40 photos sont toutes des `kkairis-nsn-*.jpg` : une photo par NSN, prise
dans le lot Kkairis.

## Point important

Les 40 fiches inactives ont toutes un **NSN repris par une fiche active**
(41 lignes : une inactive — `6650007043549` — a deux actifs sur le même NSN).

Et dans les **40 cas sur 40**, la photo de la fiche active est **la même** que
celle de la fiche inactive : les deux fiches pointent vers le même fichier
`kkairis-nsn-*.jpg`.

Conséquence : **aucune photo n'est perdue si l'on vide les `image_key` des
fiches inactives** — l'actif garde la sienne. Les 40 fichiers restent
référencés par les fiches actives.

## Ce que je propose

1. **Ne rien supprimer** : les fichiers image servent encore aux fiches actives.
2. **Vider `image_key` des 40 fiches inactives** (migration conditionnelle :
   `where active is not true and code = '…' and image_key = '…'`), pour qu'une
   fiche désactivée ne porte plus de photo et ne puisse pas la réafficher par
   erreur. Effet de bord : plus aucun « visuel » dans une fiche masquée.
3. **Alternative sans migration** : laisser tel quel — ces fiches ne sont pas
   affichées sur le site, la photo est dormante.

Le point 2 est le plus propre : il aligne l'état des fiches inactives sur
l'état « sans photo » et évite qu'un retour en actif ne réaffiche une photo
sans contrôle.

## Liste

`docs/photos-orphelines-fiches-desactivees.csv` — 40 lignes, colonnes
`code_inactif;nsn;nom;plateforme;part_number;image_key;code_actif;photo_identique_actif`.

| Plateforme | Fiches |
|---|---:|
| M48A5 / M60 / MOLF | 21 |
| M113 A1, A2, A3 / M577 A2 / M901 | 9 |
| M88A1, A2 | 6 |
| Diğer Ürünler | 3 |
| M109 A1, A2 / M110 A1, A2 | 1 |

Aucune de ces 40 fiches n'est active ; aucune suppression de produit n'est
proposée.

## Décision d’intégration

La branche locale de catalogue ajoutait cette opération sous le numéro
`0120`, déjà attribué dans la branche d’intégration à la migration de contrôle
des releases. La version revue a donc été renumérotée en
`0126_vider_photos_fiches_desactivees.sql`. Elle n’a pas encore été exécutée
sur la base de production : le contrôle de journal confirme seulement que
l’entrée `0126` est cohérente dans le dépôt. Chaque UPDATE garde les trois
conditions exactes (fiche inactive, code et ancienne clé d’image), ne supprime
aucune fiche ni aucun fichier et ne remplace aucune autre valeur.

## Historique de la branche catalogue avant renumérotation

 — appliquée en local le 26 décembre

`drizzle/migrations/0120_vider_photos_fiches_desactivees.sql` : 40 UPDATE
conditionnels (`active IS NOT TRUE`, code exact, `image_key` exact), entrée
ajoutée au journal (`idx` 123), contrôle `node scripts/check-migrations.mjs`
OK.

Résultat après `npm run db:migrate` :

| Mesure | Avant | Après |
|---|---:|---:|
| Fiches inactives avec photo | 40 | **0** |
| Fiches actives avec photo | 3 900 | 3 900 |
| Actifs sans photo | 1 557 | 1 557 |
| Migrations appliquées en local | 116 | **117** |

Aucune photo perdue : les 40 fichiers `kkairis-nsn-*.jpg` restent référencés par
les fiches actives du même NSN. Retour arrière possible en relisant
`docs/photos-orphelines-fiches-desactivees.csv`.
