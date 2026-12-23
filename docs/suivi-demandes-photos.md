# Suivi des demandes de photos aux fournisseurs

Ce dépôt est public. Remplir uniquement une copie privée du CSV et y conserver les coordonnées des fournisseurs.

Tableau de suivi : une ligne par fichier plateforme de `docs/photos-fournisseurs/`.

Le tableau est aussi disponible en CSV prêt à ouvrir dans Excel :
[`suivi-demandes-photos.csv`](./suivi-demandes-photos.csv) (BOM + séparateur `;`).

## Comment s'en servir

- **fournisseur** : nom de l'entreprise à qui la demande est envoyée.
- **contact** : adresse e-mail ou nom de la personne.
- **date_envoi** : date de l'envoi (AAAA-MM-JJ).
- **statut** : à choisir parmi `à envoyer`, `envoyée`, `relancée`, `réponse reçue`, `sans réponse`, `clôturée`.
- **date_reponse** : date de la réponse (AAAA-MM-JJ).
- **photos_recues** : nombre de photos reçues (0 si aucune).
- **commentaire** : ce que le fournisseur a répondu, références retirées, etc.

## Les lignes à remplir

| Fichier | Fiches | Fournisseur | Contact | Date d'envoi | Statut | Date réponse | Photos reçues | Commentaire |
|---|---|---|---|---|---|---|---|---|
| [`5-ton.csv`](./photos-fournisseurs/5-ton.csv) | 304 |  |  |  |  |  |  |  |
| [`abrams-m1a2.csv`](./photos-fournisseurs/abrams-m1a2.csv) | 222 |  |  |  |  |  |  |  |
| [`m-911-serisi.csv`](./photos-fournisseurs/m-911-serisi.csv) | 166 |  |  |  |  |  |  |  |
| [`m48a5-m60-molf.csv`](./photos-fournisseurs/m48a5-m60-molf.csv) | 143 |  |  |  |  |  |  |  |
| [`mrap-matv-ksa.csv`](./photos-fournisseurs/mrap-matv-ksa.csv) | 129 |  |  |  |  |  |  |  |
| [`hmmwv.csv`](./photos-fournisseurs/hmmwv.csv) | 125 |  |  |  |  |  |  |  |
| [`bradley-m2a2.csv`](./photos-fournisseurs/bradley-m2a2.csv) | 109 |  |  |  |  |  |  |  |
| [`m109-a1-a2-m110-a1-a2.csv`](./photos-fournisseurs/m109-a1-a2-m110-a1-a2.csv) | 53 |  |  |  |  |  |  |  |
| [`m198.csv`](./photos-fournisseurs/m198.csv) | 51 |  |  |  |  |  |  |  |
| [`hummer-hmmwv.csv`](./photos-fournisseurs/hummer-hmmwv.csv) | 4 |  |  |  |  |  |  |  |
| [`m-s-290gd.csv`](./photos-fournisseurs/m-s-290gd.csv) | 2 |  |  |  |  |  |  |  |
| [`leopard-1a5.csv`](./photos-fournisseurs/leopard-1a5.csv) | 1 |  |  |  |  |  |  |  |
| [`m-s-240gd.csv`](./photos-fournisseurs/m-s-240gd.csv) | 1 |  |  |  |  |  |  |  |
| [`m-s-290gdt.csv`](./photos-fournisseurs/m-s-290gdt.csv) | 1 |  |  |  |  |  |  |  |

Total : 1311 fiches dans 14 fichiers.

## Rappel

Le mail type est dans [`mail-type-fournisseurs-photos.md`](./mail-type-fournisseurs-photos.md).

À réception d'une photo : la passer par `scripts/python/visuel_upload.py`, puis
renseigner `products.image_key` (jamais écraser une photo déjà présente) et
mettre à jour la ligne du tableau.
