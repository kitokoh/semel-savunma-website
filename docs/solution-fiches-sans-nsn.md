# Photos manquantes — solution pour les fiches sans NSN

Relevé du 25 décembre 2026 (base locale, fiches actives, après la migration
`0104_photos_wbparts_verifiees_25dec.sql`) :

| Point | Nombre |
|---|---|
| Fiches actives | 5 457 |
| Fiches actives avec photo | 3 883 |
| Fiches actives sans photo | 1 574 |
| … avec un NSN | 393 |
| … avec un NSN hors format `NNNN-NN-NNN-NNNN` | 9 |
| … sans NSN | 1 181 |
| … sans NSN avec au moins un P/N | 1 120 |
| … sans NSN sans aucun P/N | 61 |

Historique : au commit `a0cc736` (migration 0095) la base comptait 5 397
fiches actives, 3 818 avec photo et 1 579 sans photo (398 avec NSN, 1 181
sans NSN). Les migrations 0096 à 0099 et 0100 à 0103 ont fait évoluer le
catalogue : revérifier la base avant de citer un chiffre.

Recherche WBParts du 25 décembre 2026 : voir
`docs/photos-wbparts-a-valider.md` et `scripts/recherche-wbparts-images.mjs`.

## Pourquoi la recherche directe par P/N ne suffit pas

Un P/N seul n'identifie pas une pièce de façon unique : le même numéro peut
servir sur plusieurs NSN (exemple `12342645` → 3 NSN différents sur
nsnlookup : 2530-01-422-9390, 3040-01-358-2102, 2530-01-188-3684). Les
moteurs d'images (Bing, DuckDuckGo) donnent surtout des pièces sans rapport,
des schémas ou des images de concurrents ; DuckDuckGo bloque après quelques
requêtes (HTTP 403).

## Solution en 3 étapes

1. **Retrouver le NSN à partir du P/N chez les concurrents.**
   - `nsnlookup.com` : `GET https://www.nsnlookup.com/search/national-stock-number-nsn?q=<P/N>`
     renvoie les NSN candidats avec leur photo
     (`https://www.nsnlookup.com/images/nsn/...webp`). Exemple `12338300` →
     4710-01-185-9665 et 4710-12-338-3003.
   - `wbparts.com` : `GET https://www.wbparts.com/search.cfm?q=<P/N>` renvoie
     une page `/rfq/<NSN>.html` ou une liste de NSN. Chaque page porte la
     légende `PN: … NSN: …` imprimée sur la photo.
   - `hummerpartsguy.com` : le sitemap public contient 19 225 fiches dont les
     URL portent le P/N (`…-PN-12339846-OEM_p_411.html`) et la page donne le
     NSN et la photo.
2. **Lever l'ambiguïté avant d'accepter.**
   - Ouvrir la page NSN candidate et vérifier que le P/N de la fiche y figure
     (tableau « Part Numbers » de nsnlookup, légende de la photo WBParts).
   - Croiser la désignation (nom TR/EN de la fiche) et la plateforme avec le
     titre de la page NSN. Si plusieurs NSN restent possibles, écarter la
     fiche.
   - Comme pour les fiches à NSN : rejeter tout autre NSN visible, les
     schémas, logos et photos d'une autre pièce.
3. **Publier.**
   - La photo retenue passe par `scripts/python/visuel_upload.py` (carré
     760 px, fond commun, filigrane Semel), puis est enregistrée sous
     `/images/products/verifie-nsn-<NSN>.jpg` (ou `verifie-code-<code>.jpg`).
   - Un `UPDATE` conditionnel par code exact avec `image_key` vide, dans une
     migration `DATA-SAFETY-REVIEWED` avec sauvegarde `pg_dump`.

## Travail déjà fait le 24 et 25 décembre 2026

### Travail demandé (Buffy)

- 16 photos Bing/WBParts (migration 0090) et 10 photos WBParts (migration
  0092) : 26 fiches gagnent une photo réelle, vérifiée à l'œil.
- Les 235 fiches sans photo qui avaient un NSN sont passées sur les pages RFQ
  WBParts (11 pages avec photo, 10 retenues, 1 rejetée).
- Migration 0093 : retrait de 39 correspondances Kkairis non vérifiées à l'œil.
- Sitemap modelautomotiveparts.com (124 752 produits) : 3 correspondances P/N,
  dont le relais `0035452705` publié.
- Sitemap hummerpartsguy.com (19 225 produits) : 2 correspondances P/N
  exploitables.
- Script `scripts/recherche-nsn-par-pn.mjs` et recherche nsnlookup
  P/N → NSN : terminée le 25 décembre 2026 (section suivante). Aucune
  écriture en base.

### Agent parallèle (MES Agent)

- 39 correspondances Kkairis par rapprochement automatique NSN/P/N (migration
  0090), non vérifiées à l'œil : retirées par la migration 0093.
- Migration 0091 : 135 clés `web-nsn-*` sans fichier remises à NULL.
- Migrations 0094 (`7a65197`, 94 fiches) et 0095 (`a0cc736`, 92 fiches) :
  186 fiches reçoivent un NSN et une photo nsnlookup, pris dans le JSON de la
  recherche (section suivante). Règle annoncée : P/N exact. Contrôle visuel
  non tracé.
  - 153 fiches : un seul NSN candidat porte le P/N exact ; c'est celui retenu.
  - 27 fiches : plusieurs NSN candidats portent un P/N exact ; le NSN qui a
    une photo a été retenu. Ambigu : à contrôler à l'œil ou à retirer.
  - 6 fiches : le NSN retenu n'a pas de P/N exact (exemples `STK-1UTX0NFD`,
    `STK-61VYXJRK`, `STK-8DAF9ETR`, `STK-ITM2QLZI`). À contrôler à l'œil ou
    à retirer.
- Autres commits : `a41ef04` (fiche des migrations à rejouer en production),
  `8548803` (checklist de mise en production).

## Limites techniques à connaître

- WBParts limite le débit (~2-3 s entre requêtes ; HTTP 429 sinon). Son API de
  recherche accepte `/search.cfm?q=<P/N>` ; les images bloquent le hotlink
  direct : passer par `https://images.weserv.nl/?url=…&w=900&output=jpg`.
- nsnlookup : Cloudflare renvoie HTTP 429 aux requêtes `fetch` de Node.
  Utiliser `curl` (voir le script). Le serveur limite fortement le débit :
  1 seul travailleur, pause de 1,1 à 1,5 s entre fiches, reprise après
  12 s × numéro d'essai sur HTTP 429 ou 5xx. Débit réel : environ 0,3 fiche
  par seconde. Plusieurs travailleurs déclenchent des 429 en rafale.
- Les photos viennent de sites publics de concurrents : les droits d'usage
  restent à confirmer avant diffusion commerciale.
- Pour les 61 fiches sans NSN ni P/N, il n'y a pas de recherche automatique
  possible : demande fournisseur ou photo maison.

## Recherche nsnlookup P/N → NSN (terminée le 25 décembre 2026)

Script : `scripts/recherche-nsn-par-pn.mjs` (`--reprendre`, `--workers 1`,
`--limite N`). Résultat brut : `docs/photos-nsnlookup-pn-a-valider.json`
(1 306 fiches, 1 658 requêtes HTTP, toutes en 200 après reprise). Aucune
écriture en base.

| Point | Nombre |
|---|---|
| Fiches sans NSN interrogées (avec P/N testable) | 1 306 |
| … avec au moins un NSN candidat | 1 166 |
| … sans candidat | 140 |
| … avec un seul candidat | 583 |
| … avec 2 à 5 candidats | 213 |
| … avec 6 candidats ou plus | 370 |
| … avec au moins une photo dans les candidats | 231 |

Détail des 583 fiches à candidat unique : 561 ont un candidat dont le P/N
correspond exactement à la requête ; 114 ont une photo.

Après les migrations 0094 et 0095 (186 fiches traitées), il reste 1 120
fiches de cette liste sans NSN : 140 sans candidat, 484 à candidat unique
(463 avec P/N exact, dont 16 avec photo), 173 avec 2 à 5 candidats et 323
avec 6 candidats ou plus. 44 fiches ont plusieurs candidats, dont au moins un
avec P/N exact et une photo.

Méthode : 1 à 2 jetons P/N par fiche (le premier jeton qui donne des
candidats arrête la recherche). Le JSON est mis à jour au fil de l'eau.

Avant de publier une fiche : ouvrir la page NSN, vérifier que le P/N de la
fiche y figure, croiser la désignation et la plateforme, puis contrôler la
photo à l'œil. Rejeter tout autre NSN visible, les schémas, les logos et les
photos d'une autre pièce. Une désignation qui ne correspond pas est un motif
de rejet (exemple `A10010` : `DISC SET` → 2540-15-194-3398
`MOTOR,WINDSHIELD WIPER,ELECTRIC`).

## Mesure sur échantillon (24 décembre 2026, avant 0094 et 0095)

30 fiches sans NSN prises au hasard parmi les 1 211 fiches sans NSN à P/N
numérique de l'époque (1er P/N interrogé sur nsnlookup) : 16 donnent au moins
un NSN candidat, 5 donnent un seul NSN candidat (sans ambiguïté), 3 ont une
photo dans les résultats. Le rendement exploitable est donc d'environ 5
fiches sur 30 avant contrôle visuel, principalement quand le P/N n'a qu'un
seul NSN.
