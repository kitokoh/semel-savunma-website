# Restauration des fichiers image du catalogue — 25 décembre 2026

> Mise à jour du 31 décembre 2026. Les [six chemins ont été rétablis et contrôlés en local](qualite-catalogue/reprise-187-31-decembre.md). Les chiffres ci-dessous décrivent l’audit initial.

Audit local de chaque chemin `/images/products/...` référencé par les migrations
Drizzle.

## Résultat

- 2 034 chemins d'image sont référencés par les migrations du dépôt.
- 136 fichiers exactement correspondants ont été récupérés dans les objets Git
  locaux, y compris des commits qui n'étaient plus rattachés à une branche.
- Aucun fichier déjà présent n'a été remplacé et aucune ligne de produit n'a
  été modifiée pendant cette récupération.
- Après récupération, 6 chemins restent sans fichier local. Les fiches concernées
  et leur ancienne référence sont listées ci-dessous.

| Code produit | NSN | Fichier manquant |
|---|---|---|
| `QAHA4WD5D3` | `1240-01-149-8302` | `verifie-nsn-1240-01-149-8302.jpg` |
| `N283HTFDYZ` | `3110-00-812-7805` | `verifie-nsn-3110-00-812-7805.jpg` |
| `4710011859666` | `4710-01-185-9666` | `verifie-nsn-4710-01-185-9666.jpg` |
| `4720007413492` | `4720-00-741-3492` | `verifie-nsn-4720-00-741-3492.jpg` |
| `163K5S4DZ9` | `5305-00-638-8920` | `verifie-nsn-5305-00-638-8920.jpg` |
| `5306014382320` | `5306-01-438-2320` | `verifie-nsn-5306-01-438-2320.jpg` |

## Suite

Retrouver et vérifier une photo correspondant exactement à chacun des six NSN.
Ne pas remplacer un visuel par une pièce seulement ressemblante. Si aucune
photo fiable n'existe, laisser le visuel de remplacement prévu par le site et
garder la fiche dans la liste de validation.
