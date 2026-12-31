# Surveillance du stockage de SEMEL

Le contrôle [SEMEL storage guard](https://github.com/kitokoh/semel-savunma-website/actions/workflows/vds-storage.yml)
est lancé chaque jour à 04 h 17 UTC. Il n'efface rien lors du passage programmé.
Le contrôle manuel utilise la même file de production que les livraisons. Il faut
éviter une opération parallèle depuis une console SSH.

| Résultat dans Actions | Suite |
|---|---|
| CAPACITY_READY | Au moins 8 Gio disponibles. |
| CAPACITY_LOW | Entre 5 et 8 Gio. Prévoir de la capacité avant une autre livraison. |
| CAPACITY_BLOCKED_ELIGIBLE | Moins de 5 Gio. Des images anciennes remplissent les critères de récupération. |
| CAPACITY_BLOCKED | Moins de 5 Gio et aucun candidat attesté. Prévoir une extension du disque ou une revue de stockage séparée. |
| CAPACITY_UNAVAILABLE | Contrôle non concluant. Vérifier la connexion, l'état du service, la version et les images actives. |

Pour examiner la situation, choisir **Run workflow** sur `main`, puis **check**.
Une alerte apparaît comme une exécution en échec. Les abonnements aux alertes
Actions relèvent du compte GitHub. La livraison conserve son propre seuil de
blocage à 5 Gio.

La commande manuelle **recover** retire au plus cinq images Docker obsolètes
dans la limite d'un objectif de 8 Gio libres. Elle protège la version active,
les deux versions précédentes, les conteneurs arrêtés ou actifs et toutes les
images encore étiquetées. Elle ne touche ni aux volumes, ni aux répertoires
de livraison, ni aux sauvegardes, ni au courrier, ni aux APK.

Une ancienne image web doit être associée à un identifiant Docker complet
fourni dans le journal du job de déploiement réussi. Il faut aussi retrouver
sa balise de construction, son chargement sur le VDS, le commit actif à la
fin de ce job et la configuration d'exécution attendue. Les identifiants
partiellement masqués sont ignorés. Les images de migration possèdent leur
propre balise et révision de construction qui doivent correspondre à la
livraison conservée dans l'historique. Délai minimal de 12 heures avec
preuve d'export, 24 heures pour une image de migration sans cette preuve.

Les contrôles sont répétés avant chaque retrait, sans option de suppression
forcée. La santé de SEMEL et de la base est relue après chaque retrait.
Un résultat sous le seuil d'alerte après récupération ne veut pas dire que
l'opération a été annulée. Mesurer de nouveau et ne jamais réduire le seuil
de livraison pour contourner une alerte.

## Estimer l’espace des APK

Le diagnostic chiffré de capacité en mode `storage_breakdown` publie un
rapport scellé au format `storage-v3`, limité aux métadonnées et sans nom
de fichier ni identifiant de version :

- `free` : espace disponible en octets sur le disque Docker, après
  vérification que `/var/lib/docker` est un répertoire réel non lié ;
- `docker_df` : répartition `docker system df` (type d’objet et part
  récupérable), filtrée et bornée en longueur ;
- `release_sizes` : les trois plus gros répertoires de version SEMEL,
  identifiés par leur nom de révision de 40 caractères hexadécimaux ;
- `mounts` : points de montage sous `/opt/semel`, caractères filtrés.

Un résultat incomplet ou hors bornes fait échouer le rapport plutôt que
de produire une estimation approximative. Le détail par paire d’APK
(`pairs`, `older`, `older_bytes`) n’est plus émis par ce format : il
n’était pas vérifiable sans les liens actifs, et le plan de rétention
`scripts/plan-semel-retention.py` le recalcule, en lecture seule, à
partir des preuves et des liens contrôlés.

Le rapport ne contient aucun nom de fichier ni identifiant de version.
La date d’un fichier ne prouve ni sa signature ni sa disponibilité dans
une sauvegarde. Vérifier ces éléments et les dépendances de retour arrière
avant toute décision d’archivage. Ce contrôle ne modifie aucun APK.
