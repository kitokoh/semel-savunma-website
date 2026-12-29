# Lot B · #187 — Pièces avec image et sans NSN : méthode et résultats agrégés

> Branche `catalogue/187-b-nsn-sur-photo` · 41 fiches actives (image présente, NSN absent).
> Travail en **lecture seule** : aucune écriture en base, aucune photo modifiée, aucune suppression,
> aucune migration, aucune publication. Document agrégé, non nominatif, sans export brut ni média.

## Objet

Comparer la **référence fabricant** (`part_number` / P/N porté par le libellé) et le **marquage
vérifiable** avec une **nomenclature officielle** (NSN / MILSPEC) ou une **source fabricant**, afin de
proposer un NSN seulement lorsqu'il est documenté. Les fiches ambiguës restent **en attente**, photo
inchangée. Aucun NSN n'est déduit de la seule ressemblance visuelle.

## Méthode

1. Extraire la référence fabricant de chaque fiche (`part_number`, P/N du `nom_fr`).
2. Croiser avec une nomenclature officielle (NSN/MILSPEC) et/ou une source fabricant.
3. Corroborer le NIIN : pour les fiches dont le second `part_number` correspond au NIIN porté par le
   nom de fichier `verifie-nsn-<FSC>-<NIIN>.jpg`, vérifier que le NSN existe et que l'item name
   officiel est cohérent avec le libellé et la plateforme.
4. Grader la certitude et consigner source, date, point à confirmer et contrôle des droits.
5. Ne rien proposer quand la référence est absente, non standard, ou en conflit.

### Garde-fou : artefact de nommage `nsn3120-00-491-0314`

La chaîne `3120-00-491-0314` (= « Bearing Half Set, Sleeve », M48A5/M60/M88) apparaît dans ~21 noms
de fichier du lot pour des pièces sans rapport (buse, flexible, interrupteur, câblage…). Un NSN unique
ne peut couvrir ces articles : c'est un **artefact de nommage**, pas le NSN de la pièce. Il n'a servi à
aucune déduction.

## Résultats agrégés

| Catégorie | Fiches | NSN proposé ? |
|---|---:|---|
| 1 · NSN confirmé par nomenclature officielle (certitude **élevée**) | 8 | Oui — à intégrer après revue |
| 2 · Numéro résolu, **point à confirmer** (certitude moyenne) | 2 | Oui, sous réserve |
| 3 · Référence fabricant confirmée, **NSN absent** (pièce commerciale/OE non codifiée) | 10 | Non — en attente de codification |
| 4 · Ambigu, aucune référence vérifiable | 21 | Non — en attente, photo inchangée |
| **Total** | **41** | **8 proposés fermes + 2 sous réserve** |

Aucune fiche sur les 41 n'a reçu de NSN par simple ressemblance visuelle. Les 10 NSN proposés
(catégories 1 et 2) reposent sur une correspondance documentaire vérifiée en nomenclature officielle.

### Contrôle du 2026-12-29 — les 10 propositions (décomptes)

Relevé d'une référence fabricant (P/N + CAGE ou MILSPEC) et d'une source précise, **indépendantes du
nom de fichier** : les 10 propositions portent une référence fabricant distincte du NIIN, et aucune
ne s'appuie sur le nom de fichier `verifie-nsn-…jpg`.

| Verdict | Fiches |
|---|---:|
| NSN confirmé (référence fabricant + source publique concordantes) | 8 |
| À confirmer (motif à trancher) | 2 |
| Écarté | 0 |
| **Total** | **10** |

- 8 des 10 fiches portent le NIIN recopié comme second `part_number` : ce n'est pas une référence
  fabricant, la preuve repose sur le premier P/N et sa CAGE.
- Le statut « Cancelled » de 6680-00-933-3600 n'est **pas** retrouvé sur les sources publiques consultées : le
  motif est retiré. Le P/N 98013043 (FNSS, CAGE T0720) est confirmé au cross-reference officiel ; reste
  à confirmer le libellé « Indicateur, L » / plateforme « 5-TON » face à l'item officiel.
- Pour 2510-01-321-1221, le conflit est **de libellé** (« Vis Goupille » pour « Shackle, Screw Pin ») ;
  le NSN et la référence Oshkosh 3819275 sont cohérents.

Détail par code et sources : dossier privé (non commité), voir « Reproduction ».

### Catégorie 1 — NSN confirmés (certitude élevée)

Correspondance documentaire : le second `part_number` = NIIN, NSN existant, item name officiel cohérent
avec le libellé/la plateforme ; plusieurs MPN cross-listés par la nomenclature.

| Code | NSN proposé | Item name officiel |
|---|---|---|
| STK-HP8OWSNG | 6615-01-010-3272 | Gyroscope, Rate |
| STK-SPRMXZRB | 4930-00-477-8276 | Separator, Water, Liquid Fuel |
| STK-SVCQ562K | 5305-00-531-1097 | Screw, Cap, Hexagon Head (via MILSPEC MS35308-365) |
| STK-WGC3HO7K | 4820-01-056-1116 | Valve, Tee |
| STK-WQENCVIV | 5140-00-473-6256 | Tool Bag |
| STK-X88U2RZE | 5930-00-126-2470 | Switch, Sensitive |
| STK-YMF70RR0 | 2530-01-243-1343 | Parts Kit, Relay Valve, Air Pressure |
| STK-YP3E9TQG | 2940-01-129-7473 | Intake Air Cleaner |

### Catégorie 2 — Numéros résolus, à confirmer avant intégration

| Code | NSN | Point à confirmer |
|---|---|---|
| STK-U2NT1IJX | 6680-00-933-3600 | Référence fabricant confirmée : P/N 98013043, CAGE T0720 (FNSS Savunma Sistemleri) figure au cross-reference officiel ; spécification définitive MS24544-2 (CAGE 96906), MIL-I-10986. Statut « Cancelled » **non retrouvé** (sources publiques consultées : NSN actif). Reste à confirmer : libellé « Indicateur, L » / plateforme « 5-TON » vs item officiel et type 24 V DC. |
| STK-WPCEXRL0 | 2510-01-321-1221 | **Conflit de libellé** : nom FR « Vis Goupille » vs item officiel « Shackle, Leaf Spring Assembly » (P/N Oshkosh 3819275 cohérent). Décision de renommage à prendre. |

### Catégorie 3 — Référence fabricant confirmée, NSN en attente

Pièces commerciales / OE authentifiées auprès d'une source fabricant, mais **sans codification OTAN
publique fiable** : Mercedes-Benz (0001802509, A0021548406, A0035452705, A0125422517), Bosch
(0281002117, 0290003029, 1460100707), hose Hummer 606401012, GM 12555733 et 13104854. Aucun NSN n'est
asserti. Cas notable : un revendeur affiche « NSN:0281002117 » alors qu'il s'agit du **part number Bosch**
(format NSN invalide) — signalé, non repris.

### Catégorie 4 — En attente (aucune déduction)

21 fiches sans référence vérifiable : codes SKU internes (7 × « Câblage embrochable » `W…VS8204G0xx`,
`3N84KWXQUG`), libellés génériques auto (`2463103004`, `28011961`), libellés anomiques (`2460300005`
« Nouveau Zélande »), références Mercedes non standard et noms auto-traduits (`A0000405…`), libellés turcs
sans PN (`Akrobara Palatzou`, `Set Plastik…`), PN non confirmés (`148P591`, `PP97075`, `A0005450481`) et
un **conflit** nom/fichier (`RTT46BWTEU`, photo partagée 3 fiches, `web_non_verifie`). Identification à
faire en atelier ; photo inchangée.

## Contrôle des droits / provenance (signalé)

- Images préfixées `kkairis-` : provenance = revendeur tiers **Kairis Parts** (nom à retirer des contenus
  publics selon #187) ; droits d'usage des photos à confirmer. Ne pas réutiliser sans autorisation.
- `web_verifie` / `web_non_verifie` : sources web, droits à confirmer avant réutilisation publique.
- `inconnue` : provenance inconnue, droits à confirmer.
- Le remplacement des images tierces relève d'un autre lot ; **aucune image n'a été modifiée ici**.

## Blocages / à confirmer par le responsable

1. **Catégorie 2** : confirmer le libellé de STK-U2NT1IJX (P/N 98013043 et NSN documentés ; statut
   « Cancelled » retiré, non vérifié) et trancher le libellé de STK-WPCEXRL0 avant toute intégration.
2. **Catégorie 3** : décider si une codification OTAN interne est disponible pour les pièces OE
   Mercedes/Bosch/GM ; sinon les maintenir sans NSN.
3. **Catégorie 4** : transmettre les 21 fiches à l'atelier pour relevé de marquage ; aucune ne doit
   recevoir de NSN en l'état.
4. **Intégration** : les 8 NSN de catégorie 1 sont proposés à la revue ; l'écriture en base reste à la
   charge du responsable après validation (hors périmètre de ce lot).

## Reproduction

Lecture seule du fichier de répartition `…-B-nsn-seul.csv` ; recherches de nomenclature officielle
(NSN/MILSPEC) et de sources fabricant. Détails par code (sources, dates, certitude, points à confirmer,
droits) dans le dossier privé, non commité : `D:/Codex-Semel/output/audit-187/lot-b-evidence-2026-12-29.md`
et `D:/Codex-Semel/output/audit-187/lot-b-controle-2026-12-29.md` (contrôle des 10 propositions).
Aucun accès base de production, aucun secret, aucune donnée client, aucun courriel.
