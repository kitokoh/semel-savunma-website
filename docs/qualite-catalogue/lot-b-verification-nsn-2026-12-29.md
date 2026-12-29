# Lot B · #187 — Vérification publique des 8 NSN de la catégorie 1

- Branche : `catalogue/187-b-nsn-sur-photo`
- Date de consultation : 2026-12-29
- Périmètre : les 8 NSN proposés dans `docs/qualite-catalogue/lot-b.md`,
  catégorie 1 (certitude élevée).
- Méthode : recherche web publique (nsnlookup, parttarget, wbparts, aerobase,
  military-fasteners, fournisseurs) ; **aucun accès base, aucune écriture,
  aucune photo modifiée**. Les sources sont des pages publiques, la date de
  consultation est celle de ce relevé.

## Résultat

| # | Code | NSN | Désignation officielle | Sources concordantes | Verdict |
|---:|---|---|---|---|---|
| 1 | STK-HP8OWSNG | 6615-01-010-3272 | Gyroscope, Rate | nsnlookup INC 20600, parttarget (P/N 11608336, CAGE 19207), aircraft-instruments | **confirmé** |
| 2 | STK-SPRMXZRB | 4930-00-477-8276 | Separator, Water, Liquid Fuel | nsnlookup FSC 4930, wbparts, aerobase (P/N 10086291), parttarget (Fleetguard 256546) | **confirmé** |
| 3 | STK-SVCQ562K | 5305-00-531-1097 | Screw, Cap, Hexagon Head | parttarget (MS35308-365), military-fasteners (MS35308-365 → 5305-00-531-1097) | **confirmé** |
| 4 | STK-WGC3HO7K | 4820-01-056-1116 | Valve, Tee | wbparts, oshkoshequipment, lqlite/FLIS (CAGE 11331), alphaaerospace (Bendix 287238) | **confirmé** |
| 5 | STK-WQENCVIV | 5140-00-473-6256 | Bag, Tool | nsnlookup, aerobase, armyproperty, abilityone, nsndepot | **confirmé** |
| 6 | STK-X88U2RZE | 5930-00-126-2470 | Switch, Sensitive | wbparts, defencosa (P/N 10864130), parttarget (ANK 40001), kkairis (NSN alternatif) | **confirmé** |
| 7 | STK-YMF70RR0 | 2530-01-243-1343 | Parts Kit, Relay Valve, Air Pressure | nsnlookup FSC 2530, parttarget (GM 15535367), asap (Haldex 102802) | **confirmé** |
| 8 | STK-YP3E9TQG | 2940-01-129-7473 | Air Cleaner, Intake | nsnlookup FSC 2940 (16/06/1982), iso-group | **confirmé** |

**8 NSN sur 8 confirmés** par au moins deux sources publiques indépendantes, avec
une désignation officielle identique ou équivalente à celle du tableau du lot B.

## Points à retenir (sans déduction)

- Les 8 NSN existent bien en nomenclature publique ; la correspondance
  **fiche → NSN** reste celle établie dans le lot B (second `part_number` = NIIN,
  item name cohérent avec le libellé et la plateforme). La vérification publique
  confirme le **numéro** et sa **désignation**, pas l'identité physique de la
  pièce stockée.
- `STK-SVCQ562K` : le NSN passe par la norme MILSPEC `MS35308-365`
  (vis à tête hexagonale 1/2-20 × 2 po) ; concordance entre la norme et le NSN
  sur deux sources.
- `STK-WGC3HO7K` : plusieurs fabricants détiennent ce NSN (CAGE 11331,
  06853/Bendix, 287238) — numéro partagé, pas une erreur.
- `STK-X88U2RZE` : un revendeur (kkairis) le cite comme « NSN alternatif » d'un
  autre NSN (5930-00-296-5463) ; le NSN reste valide, la variante est à
  confirmer sur la pièce.
- `STK-YMF70RR0` : le NSN est porté par plusieurs P/N (GM 15535367,
  Haldex 102802, GKN 745-102802) ; end item 4210-01-137-4943 selon parttarget.
- Aucun NSN n'est retiré ni remplacé : la catégorie 1 reste « à intégrer après
  revue », l'écriture en base restant hors périmètre.
- Les droits d'usage des photos ne changent pas (voir lot-b.md) ; cette
  vérification ne porte que sur les numéros.

## Sources (pages publiques consultées le 2026-12-29)

- https://www.nsnlookup.com/nato/nato-stock-numbers/inc/20600
- https://www.parttarget.com/U-S-Army-Tank-Automotive-Command_nsn-parts_12484747-1_7080600.html
- https://www.nsnlookup.com/fsg-49/fsc-4930
- https://www.wbparts.com/rfq/4930-00-477-8276.html
- https://www.parttarget.com/Military-Standards_nsn-parts_MS35308-360_MS35308-380.html
- https://military-fasteners.com/screws/hexagon+head+cap+screws/MS35308-365
- https://www.wbparts.com/rfq/4820-01-056-1116.html
- https://www.lqlite.com/CAGE/CAGE/11331/10
- https://www.nsnlookup.com/fsg-51/fsc-5140/us
- https://aerobasegroup.com/nsn/5140-00-473-6256
- https://www.wbparts.com/rfq/5930-00-126-2470.html
- https://defencosa.com/product/switchsensitive-nsn5930-00-126-2470/
- https://www.nsnlookup.com/fsg-25/fsc-2530
- https://www.parttarget.com/General-Motors-Corp_nsn-parts_15594178_171-626.html
- https://www.nsnlookup.com/fsg-29/fsc-2940

Aucun secret, aucun courriel, aucune donnée client. Vérification limitée aux
numéros publics.
