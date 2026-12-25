# Migrations catalogue à vérifier avant une release

Ce document décrit la source actuelle jusqu’à `0099`. Il ne prouve pas à lui seul quelles migrations ont été exécutées sur le VDS. Avant une release, sauvegarder PostgreSQL hors du serveur, puis relever `db.applied` et `db.expected` sur `/api/health`.

| Migration | Effet dans la version actuelle |
|---|---|
| `0094_photos_nsnlookup_pn_exact.sql` | Ajoute uniquement une photo et un NSN sur une fiche active sans photo ni NSN, quand le P/N exact donne un NSN unique. |
| `0095_photos_nsnlookup_pn_exact.sql` | Même garde-fou pour 92 fiches supplémentaires. |
| `0096_noms_francais_majuscules.sql` | Corrige 114 noms français avec une condition sur le code et l’ancienne valeur exacte. |
| `0097_normalisation_plateformes.sql` | Normalise 1 039 libellés de plateforme. |
| `0098_fusion_doublons_nsn.sql` | Aucun changement de données; doublons conservés pour revue manuelle. |
| `0099_doublons_nsn_nsnlookup.sql` | Aucun changement de données; doublons conservés pour revue manuelle. |

**Aucune fiche ne doit être supprimée, fusionnée ou désactivée automatiquement.** Voir [la liste des doublons NSN à valider](doublons-nsn-a-valider.csv). Les opérations de seed ne doivent pas remplacer les contenus modifiés depuis l’administration.

Après le merge, la CI vérifie le journal, la sécurité des migrations et leur répétition sur une base PostgreSQL jetable. En production, la release doit encore être demandée explicitement; un push sur `main` ne lance pas le déploiement.
