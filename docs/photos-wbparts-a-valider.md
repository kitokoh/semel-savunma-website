# Photos manquantes — recherche WBParts (25 décembre 2026)

Recherche de photos pour les fiches actives sans photo dans la base locale
(5 457 fiches actives ; 1 581 sans photo, dont 400 avec un NSN et 1 181 sans
NSN). Aucune écriture en base : les candidats sont dans
`docs/photos-wbparts-a-valider.json` et attendent un contrôle visuel.

## Outil

`scripts/recherche-wbparts-images.mjs` (curseur `curl`, 1 requête à la fois,
pause de 2,6 s à 3,2 s, reprise après 15 s × essai sur HTTP 429 ou 5xx) :

- `--mode nsn` : ouvre `https://www.wbparts.com/rfq/<NSN>.html` pour chaque
  fiche sans photo qui a un NSN valide (`NNNN-NN-NNN-NNNN`). Relève le titre,
  le tableau « Part Number / Cage Code / Manufacturer » et les images dont le
  nom de fichier contient le NSN (la légende `Part image for <NSN>` est
  parfois fausse : le 25 décembre, la page 3030-00-649-7564 affichait des
  fichiers `653923_5342-01-306-9965_*.jpg`, donc un autre NSN, à rejeter).
  Le champ `pnExact` indique si un P/N de la fiche figure dans le tableau.
- `--mode pn` : interroge `https://www.wbparts.com/search.cfm?q=<P/N>` pour
  les fiches sans NSN. Si WBParts redirige vers une page RFQ, le NSN est
  unique pour ce P/N. Sinon, le tableau de résultats (Part Number, NSN,
  Description, FSCG Title) est filtré sur le P/N exact ; au plus 3 pages RFQ
  sont ouvertes par fiche pour relever les images.
- Options : `--reprendre` (garde les fiches déjà traitées du JSON),
  `--limite N`, `--pause ms`.

Commandes :

    node scripts/recherche-wbparts-images.mjs --mode nsn --reprendre
    node scripts/recherche-wbparts-images.mjs --mode pn --reprendre

## Règles avant publication

1. Ouvrir la page `candidats[].page` et vérifier que le P/N ou le NSN de la
   fiche y figure.
2. Contrôler l'image à l'œil : les photos WBParts portent la légende
   `PN: … NSN: … Image © WBParts, Inc.` en bas. Rejeter une image d'un autre
   NSN ou d'un autre P/N, un schéma, un logo, une image corrompue.
3. Croiser la désignation et la plateforme de la fiche avec le nom WBParts.
4. Passer la photo retenue par `scripts/python/visuel_upload.py` (carré
   760 px, fond commun, filigrane Semel), puis écrire un `UPDATE`
   conditionnel (code + NSN + `image_key` vide) dans une migration
   `-- DATA-SAFETY-REVIEWED:` avec sauvegarde `pg_dump`.
5. Les photos sont marquées « Image © WBParts, Inc. » : confirmer le droit
   d'usage avant diffusion commerciale.

## Premiers contrôles (25 décembre 2026)

- `21HP2Q47FJ` (NSN 5305-00-068-0498, SCREW) : image
  `MS90725-1_5305-00-068-0498_12159.jpg` = sachet de vis à tête hexagonale,
  légende PN: MS90725-1 / NSN: 5305-00-068-0498. Photo réelle, retenable.
- `163K5S4DZ9` (NSN 5305-00-638-8920, HEXAGON HEAD CAP SCREW) : la première
  image (`B1821BH038C225N_5305-00-638-8920_4568.jpg`) est corrompue (bandes
  de couleur). À rejeter ; 13 autres images restent à voir.

## État au 25 décembre 2026

| Point | Nombre |
|---|---|
| Fiches sans photo avec NSN (mode nsn) | 400 |
| … NSN hors format `NNNN-NN-NNN-NNNN` (ignorées) | 9 |
| … page RFQ WBParts trouvée | 391 |
| … avec au moins une photo dont le fichier porte ce NSN | 16 |
| … photo publiée après contrôle visuel (migration 0104) | 7 |
| Fiches sans NSN avec un P/N testable (mode pn) | 1 120 |
| Mode pn | en cours (commande `--reprendre` ci-dessus) |

Après la migration 0104 : 5 457 fiches actives, 3 883 avec photo, 1 574 sans
photo (393 avec NSN, 1 181 sans NSN).

Le JSON contient aussi les photos d'emballage non retenues (sachets, cartons)
et les images rejetées : ne pas les publier.
