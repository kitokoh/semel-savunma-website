# Vérification du catalogue et des migrations — 25 décembre 2026

État lu sur la base locale `127.0.0.1:5433/messavunma`. Ce relevé ne certifie pas l’état du VDS. Avant toute release, lire `/api/health`, comparer le journal de migrations, puis faire une sauvegarde de la base hors du VDS.

## Migrations catalogue

- `0094` et `0095` ajoutent des photos uniquement quand le code et le numéro de pièce correspondent exactement, et que la fiche n’a ni photo ni NSN.
- `0096` corrige 114 noms français à partir d’une ancienne valeur exacte.
- `0097` normalise 1 039 libellés de plateforme.
- `0098` et `0099` sont intentionnellement sans modification de données. Les doublons de NSN restent actifs jusqu’à validation manuelle.
- La liste de revue est [doublons-nsn-a-valider.csv](doublons-nsn-a-valider.csv). Aucun produit n’est à fusionner ou masquer automatiquement.

Les migrations qui modifient des données utilisent des conditions exactes. Ne pas recopier de seeders locaux sur la base de production : ils ne doivent pas écraser les changements saisis depuis l’administration.

## État local relevé

| Indicateur | Valeur |
|---|---:|
| Produits au total | 5 497 |
| Actifs | 5 457 |
| Inactifs | 40 |
| Actifs sans photo | 1 557 |
| Groupes de NSN répétés à vérifier | 145 |
| Fiches dans ces groupes | 293 |

Les 149 fiches concernées par les anciennes migrations locales de désactivation ont été réactivées. Ces migrations ont été remplacées par des opérations sans effet avant publication sur `main`.

Mise à jour du 26 décembre : voir [l'état du catalogue au 26 décembre](etat-catalogue-26-decembre-2026.md) (1 557 fiches actives sans photo, 116 migrations appliquées en local pour 122 entrées au journal).

## Photos à demander aux fournisseurs

Le lot de travail est dans `docs/photos-fournisseurs-demandes/` : 1 581 fiches réparties en 23 fichiers par plateforme, avec un index et un suivi d’envoi. Aucun courriel n’est envoyé automatiquement par ces fichiers.

## Publication

Un push ou un merge sur `main` lance la CI, mais ne crée pas de release et ne déploie pas le VDS. Le déploiement reste derrière la création explicite d’une release et l’exécution manuelle du workflow sur le tag exact.
