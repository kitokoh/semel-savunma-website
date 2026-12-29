# Audit SEO des fiches produit — relevé du 29 décembre 2026

Relevé lu sur la base locale `127.0.0.1:5433/messavunma` (table `products`, fiches
`active = true`). Il actualise [l’audit du 22 décembre](./audit-seo-fiches.md), qui
portait sur 5 394 fiches. Ce relevé ne modifie aucune fiche et ne certifie pas
l’état du VDS : avant toute release, lire `/api/health` puis sauvegarder la base
hors du VDS.

## Compteurs

| Indicateur | 22 déc. | 29 déc. | Effet |
|---|---:|---:|---|
| Fiches actives | 5 394 | **5 457** | — |
| Titre au-delà de 60 caractères | 1 996 | **9** | Nom français à relire |
| Nom sans espace | n. c. | **448** | Filtre de relecture, y compris des noms corrects |
| Nom commençant par au moins six chiffres | n. c. | **8** | Vérifier la nature de chaque numéro |
| Nom mêlé de grec | 72 | **0** | Réglé |
| Plateforme en turc dans une page étrangère | 258 | **346** | Voir ci-dessous : traduite à l’affichage |
| Description sous 160 caractères | 10 | **28** | Peu de matière à citer |
| Description absente | 0 | **0** | — |
| Nom anglais absent | 236 | **0** | Réglé |
| Nom russe absent | 263 | **0** | Réglé |
| Nom ukrainien absent | 2 050 | **0** | Réglé |
| NSN absent | 1 409 | **1 202** | Pas de référence internationale |
| P/N absent | 2 259 | **2 061** | Pas de référence constructeur |
| Champ image vide | 1 847 | **1 537** | Vérifier aussi les autres sources de médias |

## Ce qui reste à traiter

### 1. Plateforme en turc — 346 fiches, mais déjà corrigée à l’affichage

Les 346 fiches portent toutes la plateforme `Diğer Ürünler`, valeur du lexique
`product_platforms` qui est traduite par `platformLabel` (`server/seo.ts`) :
« Autres produits » en français, « Other Products » en anglais, « Прочие
изделия » en russe, « Інші вироби » en ukrainien. Le HTML public, les données
structurées et les descriptions ne publient donc plus le turc (test
`server/seo.test.ts`). **Aucune correction de données n’est nécessaire** ; le
chiffre de 346 est un compteur de données brutes, pas un défaut visible.

Répartition : mécanique 173, électromécanique 73, hydraulique 36, électronique
29, moteur 28, structure 6, transmission 1.

Trois plateformes seulement restent hors lexique (`LEOPARD 1A5`, `Hummer`,
`M109 A1, A2 / M110 A1, A2`, une fiche chacune) : à ajouter au lexique si on
veut la traduction, sans effet mesurable aujourd’hui.

### 2. Noms à relire

448 fiches actives ont un nom français sans espace après suppression des blancs
extérieurs. Un nom tel que « Relais » ou « Bougie » peut être correct. Aucun nom
français ne correspond exactement au code ou au NSN après cette normalisation.
Le premier relevé isolait 294 candidats sans préciser le filtre employé. Nous
gardons ce chiffre hors du tableau tant que sa sélection reste à reproduire.
Les critères différents entre les deux dates sont marqués « n. c. ».
Pour #156, vérifier la désignation par famille et ne compléter que les
informations confirmées pour chaque fiche.

### 3. Préfixes numériques

Sur les huit noms français commençant par au moins six chiffres, quatre fiches
ont un NSN renseigné et trois préfixes contiennent ce NSN après normalisation.
Un préfixe peut également contenir une ou plusieurs références constructeur.
Préserver les noms existants et isoler chaque segment pour relecture avant toute
correction. La présence d’un NSN dans la fiche ne justifie aucune suppression.

### 4. Titre au-delà de 60 caractères — 9 fiches

Exemples : « Teledyne 902-18 Double Double inverseur 6V 8 Goupille vers-5
Circuit imprimé Relais » (83 caractères), « Gyroscope-Commande de vol-N2x00A/D
Gyroscope-Commande de vol-N1x00A/D Jiroskoplar » (81). Le rendu borne déjà le
titre à 60 caractères (`productTitle`), donc l’effet SEO est limité ; ce sont
des libellés à raccourcir à la main, pas une urgence.

### 5. Description sous 160 caractères — 28 fiches

Lors du relevé initial, quatre descriptions françaises étaient limitées à « P/N » suivi d’une référence
unique, par exemple « P/N 10922694 ». Les 24 autres descriptions courtes
peuvent déjà contenir des caractéristiques utiles. Les conserver pendant la
relecture. Le seuil de longueur est une aide au tri, sans garantie d’indexation.

### 6. Champs image et références manquants

1 537 fiches sans clé image, 1 202 sans NSN, 2 061 sans P/N : ces manques relèvent
des demandes fournisseurs déjà ouvertes (`docs/photos-fournisseurs-demandes/`,
`docs/part-numbers-fournisseurs-demandes/`), pas d’une correction de rédaction.

## Ordre de travail proposé

1. Vérifier les références des descriptions enrichies avec le responsable catalogue avant toute reprise distante.
2. Faire vérifier les huit préfixes et documenter avec précision chaque référence.
3. Traiter les libellés ambigus du lot sans espace avec les responsables du catalogue.
4. Relire les neuf noms de plus de 60 caractères et les 24 autres descriptions courtes.
5. Vérifier le rendu du lexique dans les six langues sur les pages publiées.

## Contre-vérification du 29 décembre

Après le travail local sur les quatre descriptions, la requête retourne 24 textes
français courts et aucune référence seule. Les références initiales sont à
conserver pour rapprochement avant publication.

| Code | Description initiale |
|---|---|
| 5945000798667 | P/N 10922694 |
| 6645004205072 | P/N 11640392 |
| 1015010103284 | P/N 11608338 |
| 6110000688498 | P/N 11608361 |

Le code 1015010103284 n’avait pas de P/N structuré au moment du second contrôle.
Ne pas déduire qu’un NSN remplace une référence constructeur.

### Relecture des noms en local

Après le relevé initial, les noms des codes 1015121435512, 1055010920717,
5945001162707, 5945012494761 et 5945014117118 ont été repris par le développeur
catalogue. Les NSN restent renseignés et les autres références des cinq noms
français sont conservées. Le cas 6110121786396 reste à identifier, car il ne
resterait que « D 1510 ». La procédure revue ne propose que les préfixes NSN
exacts et vérifie chaque traduction séparément. Les références au milieu ou à
la fin et les autres séquences numériques restent à relire manuellement.

## Reproduire les contrôles locaux

Le relevé utilise la colonne française pour les mesures de longueur. Les compteurs
se recoupent. Une clé image renseignée ne prouve ni la présence du fichier ni
son adéquation au produit. Cette vérification relève de #187.

~~~sql
BEGIN TRANSACTION READ ONLY;
WITH fiches AS (
  SELECT trim(name_fr) AS nom, trim(spec_fr) AS description,
    nullif(trim(nsn), '') AS nsn, nullif(trim(part_number), '') AS pn,
    nullif(trim(image_key), '') AS image,
    regexp_replace(substring(trim(name_fr) from '^[0-9 -]+'), '[^0-9]', '', 'g') AS prefixe
  FROM products WHERE active
)
SELECT count(*) AS actives,
  count(*) FILTER (WHERE image IS NULL) AS sans_image,
  count(*) FILTER (WHERE nsn IS NULL) AS sans_nsn,
  count(*) FILTER (WHERE pn IS NULL) AS sans_pn,
  count(*) FILTER (WHERE nom !~ '[[:space:]]') AS sans_espace,
  count(*) FILTER (WHERE nom ~ '^[0-9]{6,}') AS prefixe_numerique,
  count(*) FILTER (WHERE nom ~ '^[0-9]{6,}' AND nsn IS NOT NULL) AS avec_nsn,
  count(*) FILTER (WHERE nom ~ '^[0-9]{6,}' AND
    prefixe LIKE '%' || nullif(regexp_replace(nsn, '[^0-9]', '', 'g'), '') || '%') AS nsn_dans_prefixe,
  count(*) FILTER (WHERE length(nom) > 60) AS longs,
  count(*) FILTER (WHERE length(description) < 160) AS courtes,
  count(*) FILTER (WHERE description ~* '^P/N[[:space:]]+[^[:space:]]+$') AS reference_seule
FROM fiches;
ROLLBACK;
~~~

## Ce que le relevé ne prouve pas

Un relevé local ne dit rien de l’indexation réelle ni de la fiche Google :
c’est l’objet de l’issue #86 (Search Console, fiche d’établissement, consentement
et avis), qui se contrôle depuis un compte propriétaire.
