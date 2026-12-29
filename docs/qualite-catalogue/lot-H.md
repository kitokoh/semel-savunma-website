# Lot H — 48 pièces sans photo, NSN ni référence fabricant (#187)

- Branche locale : `catalogue/187-h-identification`
- Dossier de travail : `D:\Codex-Semel\187-h-identification`
- Base : `origin/catalogue/187-h-identification` @ `451da3b9`
- Mise à jour : 2026-12-29

## Périmètre

- Lot H : **48 fiches actives** sans photo, sans NSN et sans référence fabricant
  (`part_number` vide). Relevé de la base locale, aucune donnée de production.
- Source du périmètre : `docs/qualite-catalogue/catalogue-187-2026-12-29-H-identification.csv`
  (48 lignes, hors Git, non publié).
- Aucune écriture en base, aucune image, aucune migration, aucune page partagée.
- Aucun numéro ni visuel n'est déduit : ce lot prépare la collecte des preuves
  auprès de l'atelier.

## Ce que l'atelier a aujourd'hui (champs disponibles)

| Champ (`products`) | État sur les 48 fiches | Usage pour l'identification |
|---|---|---|
| `code` | 48 renseignés, tous distincts | Identifiant de travail, **jamais un numéro de pièce**. 25 codes alphanumériques à 10 signes, 17 codes `STK-…` (ex-`stock_code`) et 6 codes à préfixe/forme propres (`A11659`, `A11661`, `A11662`, `W16VS8204G021`, `W5VS8204G017`, `W9VS8204G028`). |
| `name_fr` | 48 renseignés | Désignation de départ, **souvent porteuse de références** (voir plus bas). |
| `name_tr`, `name_en`, `name_ar`, `name_ru`, `name_uk` | 48 renseignés (repli documenté si vides) | Désignation multilingue : à confronter au libellé physique. Le CSV de périmètre ne porte que `nom_fr` : les autres langues ne sont pas recoupées ici. |
| `category` | 48 renseignés | Famille fonctionnelle (`mecanique` 29, `electromecanique` 15, `hydraulique` 3, `structure` 1). |
| `platform` | 48 renseignés | Plateforme annoncée (11 `M 911 Serisi`, 22 `Diğer Ürünler`, …). |
| `category_slugs` | renseignés | Rameaux catalogue ; `diger-urunler` = « Autres produits », à préciser. |
| `spec_fr`…`spec_uk` | 48 renseignés | Descriptif, à confronter au produit. |
| `nsn` | vide | **À collecter** (13 chiffres ou `NNNN-NN-NNN-NNNN`). |
| `part_number` | vide | **À collecter** (référence fabricant / P/N). |
| `stock_code` | 48 renseignés, **identiques au `code`** | Aucune information nouvelle : recopié depuis le code, jamais une référence fabricant. |
| `barcode` | vide sur les 48 | Contrôle d'étiquette, sans valeur d'identification. |
| `image_key` | vide sur les 48 | **Absence de photo** constatée. |
| `alternates` | vide sur les 48 (`{}`) | Aucune référence alternative publiée sur la fiche d'origine. |
| `attributes` | renseigné sur **1 fiche** (`2AXM6SHXVF`) | FSG 53, NIIN 00-321-6095, INC 77777, date d'attribution 01/01/1963 : signal à faire confirmer par l'atelier, **pas un NSN**. |
| `material`, `min_order_qty`, `sort_order` | renseignés ou vides selon fiche | Sans valeur d'identification. |

Champs `inventory_balances` / `inventory_movements` : **aucune ligne de stock**
rattachée aux 48 fiches (0 balance, 0 mouvement) : ni lot, ni numéro de série,
ni emplacement à relever. La base locale ne contient d'ailleurs aucune ligne
`inventory_balances` (0 sur 5 497 produits) : l'inventaire n'y est pas chargé,
ce qui explique l'absence de résultat sans prouver l'absence de stock physique
en magasin. À confirmer auprès du magasin.

Le code atelier (`server/catalogue-studio.ts`) ne cherche que le NSN, le `code`
et le `stock_code` : pour ces 48 fiches, **aucune correspondance n'est
possible** tant qu'un NSN n'est pas saisi.

## Répartition du lot

| Famille | Fiches |
|---|---:|
| mecanique | 29 |
| electromecanique | 15 |
| hydraulique | 3 |
| structure | 1 |

| Plateforme | Fiches |
|---|---:|
| Diğer Ürünler | 22 |
| M 911 Serisi | 11 |
| M48A5 / M60 / MOLF | 5 |
| STEYR 680M | 2 |
| Hummer / HMMWV | 2 |
| 5-TON | 2 |
| M/S 290GD | 1 |
| LEO 1A5 | 1 |
| ABRAMS M1A2 | 1 |
| M113 A1, A2, A3 / M577 A2 / M901 | 1 |

Photos : **0** sur les 48 (`statut_photo` = `absence`). Mentions de marque
tierce relevées : **0**. Références conflictuelles signalées : **0**.

## Questions par code produit (grille de collecte)

Pour chaque fiche, trois preuves sont demandées à l'atelier, dans cet ordre :

1. **Marquage** : photo nette du marquage ou de l'étiquette d'origine (NSN,
   P/N, numéro de lot ou de série, marque).
2. **Origine** : document ou bon de livraison, nomenclature, facture ou
   référence fournisseur.
3. **Constat** : qui a vu la pièce, quand, où elle est stockée (emplacement).

La grille est un tableau de collecte ; **les 48 fiches y figurent une par une**
avec les champs à remplir et les vérifications à faire. Les valeurs de
désignation sont reprises telles quelles, sans correction.

Grille vierge prête à remplir (48 lignes, aucune valeur déduite) :
`docs/qualite-catalogue/lot-H-grille-collecte.csv`. Les colonnes `nsn_constate`,
`pn_constate`, `fabricant_constate`, `lot_serie`, `marquage_photo`,
`document_source`, `consultant`, `date_consultation`, `etat_preuve`,
`verification` et `decision` restent vides jusqu'à la constatation en atelier.
La dernière colonne `question_atelier` reprend la demande de la fiche
(`marquage`, `marquage + document`, `marquage + variante`).

Répartition des demandes : 31 fiches « marquage », 12 « marquage + document »,
5 « marquage + variante ».

### Colonnes de la grille

| Colonne | Contenu attendu |
|---|---|
| `code` | Code produit de la fiche (clé de rapprochement). |
| `nom_fr` | Désignation de la fiche, telle quelle. |
| `famille` / `plateforme` | Renseignés par la base, à confirmer par l'atelier. |
| `marquage_photo` | `oui` / `non` / `illisible` + chemin ou nom du fichier de preuve. |
| `nsn_constate` | Numéro lu sur la pièce ou le document, **sans interprétation**. |
| `pn_constate` | Référence fabricant lue, **sans interprétation**. |
| `fabricant_constate` | Nom du fabricant ou du fournisseur lisible. |
| `lot_serie` | Numéro de lot ou de série, si présent. |
| `document_source` | Type de document (étiquette, bon, nomenclature, facture) et date. |
| `consultant` | Agent de l'atelier qui a constaté (initiales). |
| `date_consultation` | Date de la constatation. |
| `etat_preuve` | `photo` / `document` / `témoignage` / `aucune`. |
| `verification` | Contrôle appliqué (voir liste ci-dessous). |
| `decision` | `confirme` / `a_confirmer` / `ecarte`. |
| `question_atelier` | Demande par fiche (`marquage`, `marquage + document`, `marquage + variante`), colonne ajoutée dans le CSV. |

### Vérifications à faire sur les pièces

1. **Lecture du marquage** : comparer NSN lu et NSN déjà présent sur la fiche.
   En cas de divergence, ne rien corriger sans second document.
2. **Forme du NSN** : 13 chiffres ou `NNNN-NN-NNN-NNNN` ; un numéro à 10 chiffres
   n'est pas un NSN et reste en `a_confirmer`. Un NIIN seul (`00-321-6095`)
   n'est pas un NSN complet : il manque le code de classe (FSG).
3. **Référence fabricant** : vérifier que la référence lue n'est pas un code
   interne (`STK-…`) ni un numéro de série.
4. **Variante** : même pièce, même matériau, même finition ; noter tout écart
   (longueur, filetage, nombre de contacts, polarité).
5. **Plateforme** : la plateforme annoncée doit être confortée par une source
   (nomenclature, bon de livraison) ; sinon `a_confirmer`.
6. **Photo** : pièce entière, marquage lisible, sans fond ambigu ; une photo de
   famille ou de catalogue ne vaut pas preuve.
7. **Droits** : document ou photo produit par l'atelier ou fourni par le
   fournisseur avec autorisation écrite ; jamais d'image copiée d'un site tiers.
8. **Doublon** : comparer avec les autres fiches du lot et les NSN proches ; un
   doublon est signalé, jamais supprimé.
9. **Traçabilité** : consigner qui a constaté, quand et sur quel document ;
   l'absence de preuve vaut `aucune`.

## Désignations ambiguës relevées

- **Désignation porteuse de numéros** : la `name_fr` contient souvent une
  référence ou un modèle (ex. `14A1GUNP4K` → « GEPE 80508CA06 01 000 »,
  `FT4XFWQJSW` → « 2-1617030-6 HFW1201G01 M39016/6-116L 12V … », `MALKLHPQ8Y`
  → « 352202053901 Relais … »). Ces chaînes **ne sont pas des NSN** et ne
  doivent pas être recopiées dans `nsn` sans preuve physique.
- **Codes `STK-…`** : 17 codes de la forme `STK-XXXXXXXX` ; ils ressemblent à un
  code stock, pas à une référence fabricant.
- **« Gyroscope-Commande de vol »** : 8 fiches proches (`63LX9KHKDT`,
  `C5C3GWRK16`, `CYDWFMLBFH`, `KUFV2MMZ1H`, `LWMBRYRVHV`, `PQ6W84T54D`,
  `XX1DLWGK4A`, `YV935PWR2M`) avec des suffixes de modèle différents
  (`N2x00A/D`, `N1x00A/D`, `E22XXD`, `A23XXD`, `F21XXD`, `U1100A`, `GSL 82`,
  `10001-2638710 E 470 Degree/Second`) : variantes à distinguer avant toute
  saisie.
- **Relais** : 6 fiches (`BNXE9V4JS9` « 28VDC 10A 4 PDT », `FT4XFWQJSW`,
  `MALKLHPQ8Y`, `PFG9RPBKSU` « Relais 10148 », `PYB5ETQ26D`, `STK-DK9CP3MF`) :
  même famille, références différentes, à ne pas confondre. Deux libellés se
  suivent de près (`352202053901` et `3522-020-53901`) : à confronter au
  marquage, sans les fusionner.
- **Câblage embrochable** : 3 fiches (`W16VS8204G021`, `W5VS8204G017`,
  `W9VS8204G028`) même libellé, même plateforme, numéros distincts.
- **« Collier de flexible »** : 2 fiches (`STK-2Z0NK4D2`, `STK-CE5JPFXG`), même
  libellé, même plateforme, codes différents.
- **« Diğer Ürünler »** : 22 fiches sans rameau précis ; la plateforme ne peut
  pas servir de preuve.
- **Libellés trilingues mêlés** : plusieurs noms mélangent français, turc et
  anglais (« Jeu Plastic Akromparon Palantzou », « Gyroscope-Commande de vol …
  Jiroskoplar ») : la désignation est à confirmer par l'atelier, pas à
  réécrire d'office.
- **NIIN partiel (`2AXM6SHXVF`)** : la fiche porte un tableau technique avec un
  NIIN `00-321-6095` et une classe FSG 53. C'est un fragment de référence, pas
  un NSN : à faire confirmer sur la pièce avant toute saisie.

## Bilan anonymisé (48 fiches)

Aucun nom de client, aucun courriel, aucune donnée privée. Les codes produit
sont ceux du catalogue public, nécessaires au rapprochement interne.

| # | Code | Désignation FR (tronquée) | Famille | Plateforme | À demander |
|---:|---|---|---|---|---|
| 1 | 14A1GUNP4K | GEPE 80508CA06 01 000 | mecanique | Diğer Ürünler | marquage + document |
| 2 | 2AXM6SHXVF | Bague | mecanique | M48A5 / M60 / MOLF | marquage |
| 3 | 34LY1S6MJ1 | 2T-4548 | mecanique | Diğer Ürünler | marquage + document |
| 4 | 4Q7HKJE8YQ | 132-550-3004 EYEPIECE … | mecanique | Diğer Ürünler | marquage + document |
| 5 | 63LX9KHKDT | Gyroscope-Commande de vol-N2x00A/D … | electromecanique | Diğer Ürünler | marquage + variante |
| 6 | 7W327ARM8R | D 1510 | mecanique | Diğer Ürünler | marquage |
| 7 | A11659 | Palonnier de manutention | mecanique | STEYR 680M | marquage + document |
| 8 | A11661 | Lamakia | mecanique | M/S 290GD | marquage |
| 9 | A11662 | Jeu Plastic Akromparon Palantzou | mecanique | STEYR 680M | marquage |
| 10 | BNXE9V4JS9 | 28VDC 10A 4 PDT Relais | electromecanique | Diğer Ürünler | marquage |
| 11 | C5C3GWRK16 | Gyroscope-Commande de vol-E22XXD … | electromecanique | Diğer Ürünler | marquage + variante |
| 12 | CYDWFMLBFH | Gyroscope-Commande de vol-A23XXD … | electromecanique | Diğer Ürünler | marquage + variante |
| 13 | FT4XFWQJSW | 2-1617030-6 HFW1201G01 … | electromecanique | Diğer Ürünler | marquage + document |
| 14 | KUFV2MMZ1H | 10001-2638710 E 470 Degree/Second … | electromecanique | Diğer Ürünler | marquage + document |
| 15 | LWMBRYRVHV | Gyroscope-Commande de vol-F21XXD … | electromecanique | Diğer Ürünler | marquage + variante |
| 16 | MALKLHPQ8Y | 352202053901 Relais, Électromagnétique | electromecanique | Diğer Ürünler | marquage + document |
| 17 | PCZ8L2F2CQ | 10096954 13030280 Appareil de test … | mecanique | Diğer Ürünler | marquage + document |
| 18 | PFG9RPBKSU | Relais 10148 | electromecanique | Diğer Ürünler | marquage |
| 19 | PQ6W84T54D | Commande de vol-Haute tension Gyroscope | electromecanique | Diğer Ürünler | marquage |
| 20 | PYB5ETQ26D | 3522-020-53901 Relais | electromecanique | Diğer Ürünler | marquage |
| 21 | R9JSJC657E | 100109-3100 Dispositif de pointage … | mecanique | LEO 1A5 | marquage + document |
| 22 | S4PFXF3NH6 | Écrou double hexagone autofreiné | mecanique | Diğer Ürünler | marquage |
| 23 | STK-0YNHIXSS | Compresseur | mecanique | Hummer / HMMWV | marquage |
| 24 | STK-2JD9XD0B | Patin caoutchouc | mecanique | M 911 Serisi | marquage |
| 25 | STK-2Z0NK4D2 | Collier de flexible | hydraulique | M 911 Serisi | marquage |
| 26 | STK-3JXK9YG3 | Enveloppe, Caoutchouc | mecanique | M 911 Serisi | marquage |
| 27 | STK-6DHG1HC5 | Thermostat | mecanique | M 911 Serisi | marquage |
| 28 | STK-7W9DDVR6 | Support, Carter | mecanique | M 911 Serisi | marquage |
| 29 | STK-9IU5QCNQ | Induit de moteur | mecanique | Hummer / HMMWV | marquage |
| 30 | STK-BA7ZO4HO | Pompe, en ensemble | hydraulique | 5-TON | marquage |
| 31 | STK-BJUCQGAY | Garde-boue | structure | M 911 Serisi | marquage |
| 32 | STK-CE5JPFXG | Collier de flexible | hydraulique | M 911 Serisi | marquage |
| 33 | STK-DK9CP3MF | Relais | electromecanique | M 911 Serisi | marquage |
| 34 | STK-L2BYY1MX | Support, Crochet | mecanique | M 911 Serisi | marquage |
| 35 | STK-PICU0BSB | Douille | mecanique | 5-TON | marquage |
| 36 | STK-QOIRQ4D9 | Couvercle d’extrémité | mecanique | M48A5 / M60 / MOLF | marquage |
| 37 | STK-UR85YHWB | Appareil de vision nocturne | mecanique | ABRAMS M1A2 | marquage |
| 38 | STK-VYPDZLLK | Miroir Tête | mecanique | M 911 Serisi | marquage |
| 39 | STK-WK81BVXX | Adaptateur d’essieu | mecanique | M 911 Serisi | marquage |
| 40 | T8N5X6ZBYL | Électronique Spécial AH23CN460AB | electromecanique | Diğer Ürünler | marquage + document |
| 41 | UY86ZGUJM2 | 1025YETA59809 Traverse Servo Mécanisme | mecanique | Diğer Ürünler | marquage + document |
| 42 | UYYXA58DU8 | Compteur de vitesse-Compte-tours … | mecanique | M113 A1, A2, A3 / M577 A2 / M901 | marquage |
| 43 | W16VS8204G021 | Câblage embrochable | mecanique | M48A5 / M60 / MOLF | marquage |
| 44 | W5VS8204G017 | Câblage embrochable | mecanique | M48A5 / M60 / MOLF | marquage |
| 45 | W9VS8204G028 | Câblage embrochable | mecanique | M48A5 / M60 / MOLF | marquage |
| 46 | XX1DLWGK4A | Gyroscope GSL 82 avec 260628406-A BOARD | electromecanique | Diğer Ürünler | marquage + document |
| 47 | YV935PWR2M | Gyroscope-Commande de vol-U1100A … | electromecanique | Diğer Ürünler | marquage + variante |
| 48 | YZKCPT2T76 | 107-1-C-5/3D 16M | mecanique | Diğer Ürünler | marquage |

## Contrôles automatiques

- `node --test scripts/lot-h-identification.test.mjs` : 5 contrôles sur
  exemples fictifs (grille, colonnes, absence de déduction, codes STK, variantes).
- Relevé complémentaire du 2026-12-29 sur la base locale, en lecture seule
  (`psql` dans le conteneur `messavunma-db`) : `stock_code`, `barcode`,
  `alternates`, `attributes`, `material` et `inventory_balances` des 48 fiches.
  Aucune écriture, aucune donnée nominative.
- Contrôle de la grille `docs/qualite-catalogue/lot-H-grille-collecte.csv` :
  48 lignes, 16 colonnes, 48 codes distincts, aucune valeur de preuve
  préremplie, désignations reprises telles quelles.

## Blocages

- Aucune photo, aucun NSN et aucune référence fabricant : l'identification
  dépend entièrement de la collecte atelier. Aucun numéro n'est déduit.
- L'inventaire de la base locale est vide (0 `inventory_balances` sur
  5 497 produits) : l'absence de lot, de série et d'emplacement pour les 48
  fiches ne conclut pas à l'absence de stock en magasin. À confirmer sur le
  terrain.
- Le seul signal technique exploitable (`2AXM6SHXVF`, NIIN `00-321-6095`,
  FSG 53) reste un fragment à faire confirmer sur la pièce.
- Aucun accès à la production : les chiffres sont locaux (relevé du
  2026-12-29).
- Droits des éventuelles photos futures : à confirmer avant toute publication.

## Reproduction

```sh
node --test scripts/lot-h-identification.test.mjs
```

Le fichier de périmètre `docs/qualite-catalogue/catalogue-187-2026-12-29-H-identification.csv`
reste hors Git (`.gitignore` : `catalogue-187-*.csv`).
