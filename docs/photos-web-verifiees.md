# Photos web vérifiées — 119 fiches

Relevé du 23 décembre 2026 (base locale, `products`, fiches actives sans photo).

## Méthode

Script : `node scripts/recherche-photos-web.mjs` (Bing Images).

Pour chaque fiche active sans photo qui porte un NSN :
1. recherche sur le NSN exact, puis sur les P/N exacts quand le NSN est dérivé du P/N ;
2. le résultat est gardé seulement si le NSN exact (chiffres seuls) ou le P/N exact apparaît dans l’URL de l’image, son titre ou l’URL de la page ;
3. toute image dont l’URL ou le titre porte un **autre** NSN est écartée ; logos, placeholders et images génériques sont écartés ;
4. chaque image retenue est vue à l’œil (pièce réelle, référence visible, source) avant publication ;
5. la photo passe par la charte du catalogue (`scripts/python/visuel_upload.py` : carré 760 px, fond commun, filigrane Semel), puis est publiée sous `/images/products/verifie-nsn-<NSN>.jpg` ;
6. la migration `0083_photos_web_verifiees.sql` renseigne `image_key` uniquement si elle est vide.

## Bilan

| Étape | Nombre |
|---|---|
| Fiches actives sans photo avec un NSN | 394 |
| … avec au moins un candidat (filtre identifiant) | 222 |
| … sans aucun candidat | 172 |
| … candidat sans image téléchargeable | 43 |
| … image contrôlée à l’œil | 179 |
| … **retenue et publiée** | 119 |
| … rejetée (schéma, faux positif, étiquette seule, qualité) | 60 |

Après publication : **1645 fiches actives sans photo** sur 5 395 (au lieu de 1 764).

Les photos viennent de pages publiques de fournisseurs (WBParts, DP Equipment, eBay, Pelican Parts, Model Automotive Parts, Puch.at, etc.). La provenance est donnée pour chaque ligne. Les droits d’utilisation restent à confirmer avant diffusion commerciale.

## Photos publiées

| Code | NSN | Nom | Correspondance | Page source | Image source | Fichier |
|---|---|---|---|---|---|---|
| `1245051655` | 1245-05-165-1655 | Parça — Mekanik — M/S 290GDT | P/N 1245051655 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-fan-shroud-1245051655/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2023/08/1245051655.jpg) | `verifie-nsn-1245-05-165-1655.jpg` |
| `1460023302` | 1460-02-330-3302 | Parça — Mekanik — M/S 290GDT | P/N 1460023302 | [page](https://www.reparationinjecteur.co.uk/clavette-de-pompe-d-injection-bosch-1460023302-c2x19955927) | [image](https://www.reparationinjecteur.co.uk/Files/113801/Img/01/clavette-bosch-1460023302-2.jpg) | `verifie-nsn-1460-02-330-3302.jpg` |
| `1460134317` | 1460-13-431-4317 | Parça — Mekanik — M/S 290GDT | P/N 1460134317 | [page](https://www.bomdieselrp.com.br/bombas/1460134317-arruela-fechamento-bomba-injetora-bosch) | [image](https://images.tcdn.com.br/img/img_prod/1036114/1460134317_arruela_fechamento_bomba_injetora_bosch_3_20251126150920_ceaa15487480.jpg) | `verifie-nsn-1460-13-431-4317.jpg` |
| `1463429300` | 1463-42-930-9300 | Parça — Mekanik — M/S 290GDT | P/N 1463429300 | [page](https://trakxiondiesel.com/productos/3579-tornillo-torx-avellado-de-bomba-de-alimentacion-de-bomba-diesel-bosch-1463429300-f002d13563-81900400038-5000822067.html) | [image](https://trakxiondiesel.com/20202-large_default/tornillo-torx-avellado-de-bomba-de-alimentacion-de-bomba-diesel-bosch-1463429300-f002d13563-81900400038-5000822067.jpg) | `verifie-nsn-1463-42-930-9300.jpg` |
| `1465530900903` | 1465-53-090-0903 | COVER P/N:1465530903 | P/N 1 465 530 903 | [page](https://www.chinahanji.com/diesel/84_re_Pump02.htm) | [image](https://www.chinahanji.com/image/re_pump/Pump Assy VP37/Advance cover 1 465 530 903.jpg) | `verifie-nsn-1465-53-090-0903.jpg` |
| `163K5S4DZ9` | 5305-00-638-8920 | HEXAGON HEAD CAP SCREW | NSN | [page](https://www.hummerpartsguy.com/BOLT-HEX-HEAD-38-16-X-225_p_7797.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG07797.jpg) | `verifie-nsn-5305-00-638-8920.jpg` |
| `1VYNPQ1WM8` | 2590-12-146-1870 | Hella B36 Horn Military 24V. | NSN | [page](https://www.ebay.com.au/itm/324717814147) | [image](https://i.ebayimg.com/images/g/mRkAAOSwldpg8pMM/s-l400.jpg) | `verifie-nsn-2590-12-146-1870.jpg` |
| `2460102002001` | 2460-10-200-2001 | Parça — Mekanik — M/S 290GDT | P/N 2 460 102 001 | [page](https://www.starsdiesel.net/ve-pump-sliding-disk-2-460-102-001_p14653.html) | [image](https://www.starsdiesel.net/images/l/VE Pump Sliding Disk1 2 460 102 001.jpg) | `verifie-nsn-2460-10-200-2001.jpg` |
| `2460232022028` | 2460-23-202-2028 | Parça — Mekanik — M/S 290GDT | P/N 2460232028 | [page](https://www.kevadiesel.com/2460232028-bosch-roller-ring) | [image](https://kevadiesel.tsoftstatic.com/2460232028-bosch-roller-ring-bosch-new-18939-33-O.jpg) | `verifie-nsn-2460-23-202-2028.jpg` |
| `2461310000001` | 2461-31-000-0001 | Parça — Mekanik — M/S 290GDT | NSN | [page](https://trakxiondiesel.com/productos/3293-estribo-clip-grapa-de-bomba-diesel-bosch-2461310001.html) | [image](https://trakxiondiesel.com/18829-large_default/estribo-clip-grapa-de-bomba-diesel-bosch-2461310001.jpg) | `verifie-nsn-2461-31-000-0001.jpg` |
| `2461310001` | 2461310001 | Mekanik parça — M/S 290GDT — NSN 2461310001 | NSN | [page](https://trakxiondiesel.com/productos/3293-estribo-clip-grapa-de-bomba-diesel-bosch-2461310001.html) | [image](https://trakxiondiesel.com/18829-large_default/estribo-clip-grapa-de-bomba-diesel-bosch-2461310001.jpg) | `verifie-nsn-2461310001.jpg` |
| `2463103003004` | 2463-10-300-3004 | Parça — Mekanik — M/S 290GDT | P/N 2463103004 | [page](https://trakxiondiesel.com/productos/3294-bulon-perno-regulador-de-bomba-diesel-bosch-2463103004.html) | [image](https://trakxiondiesel.com/18834-large_default/bulon-perno-regulador-de-bomba-diesel-bosch-2463103004.jpg) | `verifie-nsn-2463-10-300-3004.jpg` |
| `2463433003001` | 2463-43-300-3001 | Parça — Mekanik — M/S 290GDT | P/N 2 463 433 001 | [page](https://www.yardizapp.ru/katalog/bosch/dizelnye-nasosy/raspred-diz-nasosy-zch/item_26221/) | [image](https://www.yardizapp.ru/upload/shop_1/2/6/2/item_26221/shop_group_image26221.jpg) | `verifie-nsn-2463-43-300-3001.jpg` |
| `2463440000005` | 2463-44-000-0005 | Parça — Mekanik — M/S 290GDT | P/N 2463440005 | [page](https://toni-einspritzpumpenservices.de/produkt/ve-vp-schraube-kraftstoffeinspritzpumpe-bosch-2463440005/) | [image](https://toni-einspritzpumpenservices.de/wp-content/uploads/2025/11/Bosch-2463440005.jpg) | `verifie-nsn-2463-44-000-0005.jpg` |
| `2463461001` | 2463461001 | Mekanik parça — M/S 290GDT — NSN 2463461001 | NSN | [page](https://www.tallerdemecanica.com/piezas-y-recambios-diesel/1487-tornillo-de-purga-de-aire-2-463-461-001.html) | [image](https://www.tallerdemecanica.com/15208-thickbox_default/tornillo-de-purga-de-aire-2-463-461-001.jpg) | `verifie-nsn-2463461001.jpg` |
| `2464618008006` | 2464-61-800-8006 | Parça — Mekanik — M/S 290GDT | P/N 2 464 618 006 | [page](http://www.chinahanji.com/diesel/84_re_Pump02.htm) | [image](http://www.chinahanji.com/image/re_pump/Pump Assy VP37/Spring 2 464 618 006.jpg) | `verifie-nsn-2464-61-800-8006.jpg` |
| `2510123223898` | 2510-12-322-3898 | Parça — Yapı — M/S 290GD | P/N 4608802506 | [page](https://www.gparts24.com/produkt/g-klasse-verbreiterung-w461-kotfluegel-w460/) | [image](https://www.gparts24.com/wp-content/uploads/2021/07/G-Klasse-w461-Verbreiterung-w460-Kotfluegelverbreiterung-Wolf-Puch-G-Modell-A4608802506-A4608802606-A4608800021-A4608800121-416x312.jpg) | `verifie-nsn-2510-12-322-3898.jpg` |
| `2520001070027` | 2520-00-107-0027 | DISK,CLUTCH,VEHICUL | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/11664387-2520-00-107-0027-disk-clutch-vehicular/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/13185426/PC050199.jpg) | `verifie-nsn-2520-00-107-0027.jpg` |
| `2520007347588` | 2520-00-734-7588 | SYNCHRONIZER,SHAFT, | NSN | [page](https://www.goliathtruckparts.com/products/synchro-assembly-for-cm60-100-080-r-100080r92-2520-00-734-7588-312766xg-s-4154-s4154-sgr-312766x-sgr312766x) | [image](https://www.goliathtruckparts.com/cdn/shop/files/312766X_v1.jpg?v=1776106552&width=1214) | `verifie-nsn-2520-00-734-7588.jpg` |
| `2520007376173` | 2520-00-737-6173 | BOOT,POWER TRANSMIS | NSN | [page](https://www.easternsurplus.net/PartDetails/2730/M54-and-M809-Series-Transmission-Shifter-Dust-Boot) | [image](https://www.easternsurplus.net/Documents/Pictures/e01ce76c-17da-456e-ba46-f581fa80f069-09242015-cropped-2520-00-737-6173 Transmission Shifter Dust Boot for M54 and M809 Series Trucks. NOS.  (3).JPG) | `verifie-nsn-2520-00-737-6173.jpg` |
| `2520009866980` | 2520-00-986-6980 | SWIVEL JOINT,PIPE | NSN | [page](https://www.alpardefence.com/urun/swivel-joint-pipe) | [image](https://www.alpardefence.com/idea/ha/61/myassets/products/696/2520-00-986-6980_min.jpeg?revision=1773498813) | `verifie-nsn-2520-00-986-6980.jpg` |
| `2520121819076` | 2520-12-181-9076 | Debriyaj pompası | P/N 0002957607 | [page](https://picclick.fr/A0002957607-Cilindro-Frizione-Mercedes-T1-Tn-E-Classe-285502581673.html) | [image](https://www.picclickimg.com/Uw0AAOSwaTFlHUnu/A0002957607-Cilindro-Frizione-Mercedes-T1-Tn-E-Classe.webp) | `verifie-nsn-2520-12-181-9076.jpg` |
| `2520123515347` | 2520-12-351-5347 | Parça — Mekanik — M/S 290GD | P/N 2012601939 | [page](https://www.pelicanparts.com/More_Info/2012601939.htm?pn=201-260-19-39-MBZ) | [image](https://cdn1.pelicanparts.com/catalog/images/SuperStock/201-260-19-39-MBZ.jpg) | `verifie-nsn-2520-12-351-5347.jpg` |
| `2520123557889` | 2520-12-355-7889 | SYNCHRONIZER,TRANSMISSION | P/N 1402720084 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-plastic-1402720084/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2024/01/1402720084.jpg) | `verifie-nsn-2520-12-355-7889.jpg` |
| `2530003188205` | 2530-00-318-8205 | PUMP ASSEMBLY,POWER | P/N 5281701001 | [page](https://www.ebay.com/itm/150626794886) | [image](https://i.ebayimg.com/images/g/VywAAOxybqpRg7ap/s-l500.jpg) | `verifie-nsn-2530-00-318-8205.jpg` |
| `2530123375746` | 2530-12-337-5746 | CALIPER FRONT RIGHT SIDE | P/N 0004201501 | [page](https://www.niparts.com/s_A3DE82/0004201501.html) | [image](https://www.niparts.com/Graphics/full/DATA_22/518207.jpg) | `verifie-nsn-2530-12-337-5746.jpg` |
| `2540011623834` | 2540-01-162-3834 | HEATER,VEHICULAR,CO | NSN | [page](https://www.nsnlookup.com/fsg-25/fsc-2540/us/2540-01-162-3834-heater-vehicular-compartment-2540011623834-011623834) | [image](https://image.nsnlookup.com/nsn/600/2540-01-162-3834-heater-vehicular-compartment-2540011623834-011623834-01.webp) | `verifie-nsn-2540-01-162-3834.jpg` |
| `2540013868790` | 2540-01-386-8790 | RESERVOIR,WINDOW WASHER | NSN | [page](https://www.walmart.com/ip/Windshield-Washer-Reservoir-Tank-Compatible-with-M998-Humvee-12342888-2540-01-386-8790-203600/3071060519) | [image](https://i5.walmartimages.com/seo/Windshield-Washer-Reservoir-Tank-Compatible-with-M998-Humvee-12342888-2540-01-386-8790-203600_1af34e60-6228-4089-bdaa-c216e48df354.506aa6a20de4519c147d27fd447b71a8.jpeg) | `verifie-nsn-2540-01-386-8790.jpg` |
| `2540121931026` | 2540-12-193-1026 | Parça — Mekanik — M/S 240GD | P/N 4606890191 | [page](https://ural-hamburg.de/Ersatzteile-Mercedes-G-Klasse-W460-W461-W463/Handschuhfach-Mercedes-G-Klasse-W460-Wolf-4606890191) | [image](https://ural-hamburg.de/media/image/product/12244/lg/ersatzteile-mercedes-g-klasse-w460-w461-w463-handschuhfach-mercedes-g-klasse-w460-wolf-4606890191.jpg) | `verifie-nsn-2540-12-193-1026.jpg` |
| `2540121931563` | 2540-12-193-1563 | Parça — Mekanik — M/S 240GD | P/N 4617250034 | [page](https://www.g-classicparts.de/karosserie/tueren/fenster/gleitstein-widerlager-seitenscheibe-vordertuer) | [image](https://www.g-classicparts.de/media/image/10/d6/0b/widerlager_seitenscheibe_mercedes_wolf_460_461_A4617250034_02.jpg) | `verifie-nsn-2540-12-193-1563.jpg` |
| `2540123175376` | 2540-12-317-5376 | Parça — Mekanik — M/S 290GD | P/N 4605251338 | [page](https://expedition-imports.com/bumper-end-cap-front-left-with-flares-460-4605251338/) | [image](https://cdn11.bigcommerce.com/s-6c8xbvj22t/images/stencil/1280x1280/products/19737/25067/ei4605251338a__57632.1685058506.jpg?c=1) | `verifie-nsn-2540-12-317-5376.jpg` |
| `2540123182053` | 2540-12-318-2053 | Parça — Mekanik — M/S 290GD | P/N 4607200546 | [page](https://r129.co/products/mercedes-4607200546-window-regulator-lifter-front-left-w460-g.html) | [image](https://cdn11.bigcommerce.com/s-ne2mleh5i7/images/stencil/2100x1400/products/17912/243070/2dc230cc-bf58-4482-868d-acc90a32900d__27043.1780321730.jpg?c=2) | `verifie-nsn-2540-12-318-2053.jpg` |
| `2540123224028` | 2540-12-322-4028 | Parça — Mekanik — M/S 290GD | P/N 0008102510 | [page](https://g-klasse.shop/product/g-class-0008102510-0008102610-sun-visors-visor-grey-mercedes-g-460-461?lang=en) | [image](https://g-klasse.shop/wp-content/uploads/2024/07/Mercedes-G-Klasse-460-461-Ersatzteile-Gebrauchtteile-Sonnenblende-Sonnenblenden-Spiegel-grau-0008102510-0008102610_1-1030x773.jpg) | `verifie-nsn-2540-12-322-4028.jpg` |
| `2540123273030` | 2540-12-327-3030 | Parça — Mekanik — M/S 290GD | P/N 0008102610 | [page](https://r129.co/products/mercedes-0008102610-interior-sun-visor-right-w460-w461-g.html) | [image](https://cdn11.bigcommerce.com/s-ne2mleh5i7/images/stencil/2100x1400/products/18003/243962/d908749e-8e1b-435c-a317-0510b5b7a6ae__51494.1781541722.jpg?c=2) | `verifie-nsn-2540-12-327-3030.jpg` |
| `2540123374860` | 2540-12-337-4860 | Parça — Mekanik — M/S 290GD | P/N 0018201144 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-wiper-arm-a0018201144/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2025/12/0018201144.jpg) | `verifie-nsn-2540-12-337-4860.jpg` |
| `2540123552766` | 2540-12-355-2766 | Parça — Mekanik — M/S 290GD | P/N 2017600202 | [page](https://picclick.fr/Original-Mercedes-Benz-Manivelle-pour-Vitre-A2017600202-W124-W201-167340702001.html) | [image](https://www.picclickimg.com/tjIAAOSw9tlm89zk/Original-Mercedes-Benz-Manivelle-pour-Vitre-A2017600202-W124-W201.webp) | `verifie-nsn-2540-12-355-2766.jpg` |
| `2590012125868` | 2590-01-212-5868 | ADAPTER,SPEEDOMETER-TACHOMETER | NSN | [page](https://comtac.parts/products/adapter-speedo-drive-humvee-hummer-h1-sp311-929-2590-01-212-5868-12338430) | [image](https://comtac.parts/cdn/shop/products/57_ca339547-90d0-4205-b336-4b36281b08d9.jpg?v=1579279122&width=1445) | `verifie-nsn-2590-01-212-5868.jpg` |
| `2590121933094` | 2590-12-193-3094 | Parça — Mekanik — M/S 240GD | P/N 4608800260 | [page](https://www.italianstorage.com/catalogo-nuovi-arrivi/mercedes/mercedes-classe-serratura-apertura-cofano-motore-nuovo-originale-a4608800260-4608800260/p/46320.html) | [image](https://www.italianstorage.com/images/GIULIA NUOVE FOTO 2026/A4608800260.jpg) | `verifie-nsn-2590-12-193-3094.jpg` |
| `2590121989604` | 2590-12-198-9604 | Parça — Mekanik — M/S 240GD | P/N 4617680249 | [page](https://www.puch.at/en/products-&-spare-parts/g-class/w460-&-w461/g-class-250-gd-wolf/body-parts/front-door-side-window-&-window-lifter/20295_24559_shop_ANGLE.aspx) | [image](https://www.puch.at/img/800/800/90/data/puch/shop/produkte/Bilder laufend/4617680249.jpg) | `verifie-nsn-2590-12-198-9604.jpg` |
| `2815011489540` | 2815-01-148-9540 | ROCKER ARM,ENGINE | P/N 23500074 | [page](https://www.summitracing.com/parts/ado-23500074) | [image](https://static.summitracing.com/global/images/prod/xlarge/ado-23500074_xl.jpg) | `verifie-nsn-2815-01-148-9540.jpg` |
| `2815012465268` | 2815-01-246-5268 | PISTON,INTERNAL COMBUSTION ENGIN | NSN | [page](https://www.nsnlookup.com/fsg-28/fsc-2815/us/2815-01-246-5268-piston-internal-combustion-engine-2815012465268-012465268-14050627-14079401-23500391-2815012465268-376346) | [image](https://image.nsnlookup.com/nsn/600/2815-01-246-5268-piston-internal-combustion-engine-2815012465268-012465268-01.webp) | `verifie-nsn-2815-01-246-5268.jpg` |
| `2815123556066` | 2815-12-355-6066 | Motor parçası — M/S 290GD | P/N 6041800143 | [page](https://ulupar.com/product-detail/mercedes-sprinter-mercedes-vito-oil-nozzle-6041800143-6041800043-117434) | [image](https://ulupar.com/uploads/products/21797/mercedes-oil-nozzle-6041800143-6041800043-6111800043.jpg?v=240801-062347) | `verifie-nsn-2815-12-355-6066.jpg` |
| `2910009070653` | 2910-00-907-0653 | PUMP,FUEL,ELECTRICA | NSN | [page](https://www.easternsurplus.net/PartDetails/3675/M35A2-Series-Pre-Heater-Fuel-Pump) | [image](https://www.easternsurplus.net/Documents/Pictures/b2991265-80c7-43e7-b86d-93c08e0ed674-10212015-cropped-2910-00-907-0653 Pre Heater Fuel Pump for M35A2 Series with Multi Fuel Engine. NOS (4).JPG) | `verifie-nsn-2910-00-907-0653.jpg` |
| `2920121927601` | 2920-12-192-7601 | Parça — Elektromekanik — M/S 240GD | P/N 0001598201 | [page](https://expedition-imports.com/glow-plug-24v-0001598201/) | [image](https://cdn11.bigcommerce.com/s-6c8xbvj22t/images/stencil/1280x1280/products/21019/25505/ei0001598201a__27302.1727828558.jpg?c=1) | `verifie-nsn-2920-12-192-7601.jpg` |
| `2930000216583` | 2930-00-021-6583 | HOSE, RADIATOR OUTLET | P/N 10938255 | [page](https://www.eriksmilitarysurplus.com/raholom55to1.html) | [image](https://s.turbifycdn.com/aah/yhst-59523690850641/radiator-hose-lower-m54a2-5-ton-10938255-24.jpg) | `verifie-nsn-2930-00-021-6583.jpg` |
| `2940011885117` | 2940-01-188-5117 | AIR CLEANER,INTAKE | NSN | [page](https://secoparts.net/products/hmmwv-m998-air-filter-housing-filter-intake-nos-12339911-2940-01-188-5117) | [image](https://secoparts.net/cdn/shop/files/s-l1600_e5525fbc-2744-4068-a4c3-1eef05ebedf5.webp?v=1718744147&width=1445) | `verifie-nsn-2940-01-188-5117.jpg` |
| `2990003698766` | 2990-00-369-8766 | Yeni Zelanda | NSN | [page](https://www.alpardefence.com/urun/2990-00-369-8766) | [image](https://www.alpardefence.com/idea/ha/61/myassets/products/045/2990-00-369-8766-7062197-heater-assy.jpg?revision=1697143329) | `verifie-nsn-2990-00-369-8766.jpg` |
| `2990009731417` | 2990-00-973-1417 | Motor parçası — M109 A1, A2 / M110 A1, A2 | NSN | [page](https://www.alpardefence.com/urun/2990-00-973-1417) | [image](https://www.alpardefence.com/idea/ha/61/myassets/products/982/2990-00-973-1417-5100032-coil-assy.jpg?revision=1774776510) | `verifie-nsn-2990-00-973-1417.jpg` |
| `2TPGS2ZC42` | 2530-01-478-1047 | BRAKE SHOE SET | NSN | [page](https://www.nsnlookup.com/fsg-25/fsc-2530/us/2530-01-478-1047-brake-shoe-2530014781047-014781047-216434) | [image](https://image.nsnlookup.com/nsn/600/2530-01-478-1047-brake-shoe-2530014781047-014781047-01.webp) | `verifie-nsn-2530-01-478-1047.jpg` |
| `3010007409623` | 3010-00-740-9623 | ADAPTER,GEAR RATIO | NSN | [page](https://secoparts.net/products/m809-222-ratio-speedometer-395-tires-5-ton-truck-7409623-3010-00-740-9623) | [image](https://secoparts.net/cdn/shop/products/adapter_angle.png?v=1571309743) | `verifie-nsn-3010-00-740-9623.jpg` |
| `3040007346780` | 3040-00-734-6780 | GEARSHAFT,HELICAL | NSN | [page](https://www.easternsurplus.net/PartDetails/6452/Spicer-6453-Transmission-3rd-Gear) | [image](https://www.easternsurplus.net/Documents/Pictures/cropped-3040-00-734-6780 5 Ton Series 5 Speed 3rd Gear (2) (Large).JPG) | `verifie-nsn-3040-00-734-6780.jpg` |
| `3040121931034` | 3040-12-193-1034 | Parça — Mekanik — M/S 240GD | P/N 4608800159 | [page](https://expedition-imports.com/engine-hood-bonnet-release-cable-4608800159/) | [image](https://cdn11.bigcommerce.com/s-6c8xbvj22t/images/stencil/1280x1280/products/19482/15874/4608800159__07053.1675878169.jpg?c=1) | `verifie-nsn-3040-12-193-1034.jpg` |
| `3110001981468` | 3110-00-198-1468 | CONE AND ROLLERS,TA | NSN | [page](https://www.goliathtruckparts.com/products/bearing-cone-3110-00-198-1468-7409349-s-22134-s22134-xx-593a-xx593a) | [image](https://www.goliathtruckparts.com/cdn/shop/files/WA593A_v1.jpg?v=1778644026&width=1214) | `verifie-nsn-3110-00-198-1468.jpg` |
| `3110123514794` | 3110-12-351-4794 | Parça — Mekanik — M/S 290GD | P/N 0039817325 | [page](https://avto.pro/part-A0039817325-MERCEDES-914/) | [image](https://i.avto.pro/partimage/common/pi-9f3dabf0f7ec5c6719bd89797cbb31bf.jpg) | `verifie-nsn-3110-12-351-4794.jpg` |
| `3120011525945` | 3120-01-152-5945 | BEARING,SLEEVE | NSN | [page](https://www.nsnlookup.com/fsg-31/fsc-3120/us/3120-01-152-5945-bearing-sleeve-3120011525945-011525945-14048454-3120011525945-3120pl0875278-5740188-sh-1200) | [image](https://image.nsnlookup.com/nsn/600/3120-01-152-5945-bearing-sleeve-3120011525945-011525945-11.webp) | `verifie-nsn-3120-01-152-5945.jpg` |
| `3120011525946` | 3120-01-152-5946 | BEARING,SLEEVE | NSN | [page](https://www.nsnlookup.com/fsg-31/fsc-3120/us/3120-01-152-5946-bearing-sleeve-3120011525946-011525946-14048457-3120011525946-3120pl0875263-5740191-sh-1370) | [image](https://image.nsnlookup.com/nsn/600/3120-01-152-5946-bearing-sleeve-3120011525946-011525946-11.webp) | `verifie-nsn-3120-01-152-5946.jpg` |
| `3120011570914` | 3120-01-157-0914 | BEARING,SLEEVE | NSN | [page](https://www.nsnlookup.com/fsg-31/fsc-3120/us/3120-01-157-0914-bearing-sleeve-3120011570914-011570914-14048456-3120011570914-3120pl0875269-5740190-sh1369) | [image](https://image.nsnlookup.com/nsn/600/3120-01-157-0914-bearing-sleeve-3120011570914-011570914-11.webp) | `verifie-nsn-3120-01-157-0914.jpg` |
| `37MWGX5ZLW` | 2920-01-131-4932 | ENGINE ACCESSORY GENERATOR | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/2920-01-131-4932-28v100a-alternator-a0014629ja-4629ja-1309060-xm1117-asv/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/13224605/P4150016_01.jpg) | `verifie-nsn-2920-01-131-4932.jpg` |
| `3B3EWH4MDT` | 2510-01-477-3968 | FRAME SECTION,STRUCTURAL | NSN | [page](https://www.hummerpartsguy.com/RAIL-FRAME-RH-103K-PAIR-GROUP-1-OBSOLETE_p_98.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG00098.jpg) | `verifie-nsn-2510-01-477-3968.jpg` |
| `4320013170692` | 4320-01-317-0692 | PUMP,ROTARY | NSN | [page](https://www.hummerpartsguy.com/HEAD-ROTOR-INJECTION-PUMP-NON-TURBO-OBSOLETE_p_1471.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG01471.jpg) | `verifie-nsn-4320-01-317-0692.jpg` |
| `4330013022573` | 4330-01-302-2573 | Parça — Hidrolik — M/S 290GD | P/N 0000780456, 453 8742-851 | [page](https://www.ebay.com/itm/137264322708) | [image](https://i.ebayimg.com/images/g/mlYAAeSwK8Np8RW8/s-l1600.jpg) | `verifie-nsn-4330-01-302-2573.jpg` |
| `4330013268037` | 4330-01-326-8037 | Su filtresi | P/N WF0207700, WF2077, 3827423, B5134, 23524403, 10011731, 25010844, 9Y-4528, DDE 23524403, WF108 | [page](https://sctegparts.com.au/WF2077-Fleetguard-Water-Coolant-Filter) | [image](https://sctegparts.com.au/image/cache/catalog/FILTERS/3 FLEETGUARD PARTS/WF2077-coolant-Filter-fleetguard-600x600.jpg) | `verifie-nsn-4330-01-326-8037.jpg` |
| `4330013988484` | 4330-01-398-8484 | FILTER ELEMENT,FLUI | NSN | [page](https://www.hummersurplusparts.com/product/luberfiner-ph1218-oil-filter-nsn-4330-01-398-8484-lot-4/) | [image](https://www.hummersurplusparts.com/wp-content/uploads/2015/01/Luberfiner-PH1218-Oil-Filter-NSN-4330-01-398-8484.jpg) | `verifie-nsn-4330-01-398-8484.jpg` |
| `4710011859666` | 4710-01-185-9666 | TUBE ASSEMBLY,METAL | NSN | [page](https://www.hummerpartsguy.com/BRAKE-LINE-MASTER-TO-PROPORTION-FRONT-103K-OEM_p_116.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG00116.jpg) | `verifie-nsn-4710-01-185-9666.jpg` |
| `4710013581943` | 4710-01-358-1943 | TUBE ASSEMBLY,METAL | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/m998-hmmwv-hummer-12342900-brake-line-master-to-prop-valve-nsn-4710-01-358-1943/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/14004631/M998-Hmmwv-Hummer-12342900-Brake-Line-Master-to-Prop-Valve-NSN-4710-01-358-1943-151535836038.jpg) | `verifie-nsn-4710-01-358-1943.jpg` |
| `4720007413492` | 4720-00-741-3492 | HOSE ASSEMBLY,NONME | NSN | [page](https://memphisequipment.com/7413492-brake-hose/) | [image](https://cdn11.bigcommerce.com/s-qzhkaimaby/images/stencil/1280x1280/products/2683/1522/4720-00-741-3492W__67391.1754934721.png?c=1) | `verifie-nsn-4720-00-741-3492.jpg` |
| `4720013022950` | 4720-01-302-2950 | TUBING ASSEMBLY,NONMETALLIC | P/N 6010700232 | [page](https://rrr.lt/en/used-part/twi423-a6010700232-mercedes-benz-g-w461-w463-1st-gen-fuel-line-pipe-hose) | [image](https://images.ovoko.com/tr/1024x768/twi/0/0/0/0/0/0/4/2/3/bc89a2af20bb1e2191dfdf419574d7dd-mercedes_benz_g_w461_463_degalu_vamzdelis_ai_zarna_os.jpg) | `verifie-nsn-4720-01-302-2950.jpg` |
| `4720123287841` | 4720-12-328-7841 | Parça — Hidrolik — M/S 290GD | P/N 0019978152 | [page](https://www.ecstuning.com/b-genuine-mercedes-benz-parts/line/0019978152/) | [image](https://c1552172.ssl.cf0.rackcdn.com/883921_x800.jpg) | `verifie-nsn-4720-12-328-7841.jpg` |
| `4720123552665` | 4720-12-355-2665 | Parça — Hidrolik — M/S 290GD | P/N 0009973952 | [page](https://mercedesonderdeel.nl/part/a0009973952-0009973952-w111-w115-w116-w123-w124-w126-w163-w201-w202-309-w461-w463-w601-w602-w611-w612-w901-w902-w903-w904-w905-w906-w907-vacuum-slang/) | [image](https://mercedesonderdeel.nl/wp-content/uploads/2026/03/A0009973952-0009973952-3M.jpg) | `verifie-nsn-4720-12-355-2665.jpg` |
| `4720123557585` | 4720-12-355-7585 | Parça — Hidrolik — M/S 290GDT | P/N 6020980283 | [page](https://www.njuskalo.hr/motor-pogonski-dijelovi/crijevo-interkulera-a6021400012-a6020980283-mercedes-e-class-w210-19-oglas-33791752) | [image](https://www.njuskalo.hr/image-xlsize/motor-pogonski-dijelovi/crijevo-interkulera-a6021400012-a6020980283-mercedes-e-class-w210-19-slika-145403033.jpg) | `verifie-nsn-4720-12-355-7585.jpg` |
| `4720123558379` | 4720-12-355-8379 | HOSE ASSEMBLY,NONMETALLIC | P/N 6040700255 | [page](https://www.pelicanparts.com/More_Info/6040700255.htm?pn=604-070-02-55-MBZ) | [image](https://cdn4.pelicanparts.com/catalog/images/SuperStock/604-070-02-55-MBZ_1.jpg) | `verifie-nsn-4720-12-355-8379.jpg` |
| `4730014785151` | 4730-01-478-5151 | CLAMP,HOSE | NSN | [page](https://www.hummerpartsguy.com/CLAMP-CONSTANT-TENSION-4-58IN-OEM_p_20577.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG20577.jpg) | `verifie-nsn-4730-01-478-5151.jpg` |
| `4730123264291` | 4730-12-326-4291 | Parça — Hidrolik — M/S 290GD | P/N 6019970572 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-fitting-6019970572/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2023/08/6019970572_juzajmhc3clz8flg.jpg) | `verifie-nsn-4730-12-326-4291.jpg` |
| `497W6RYVKE` | 5340-00-088-1254 | LOOP CLAMP | NSN | [page](https://www.hummerpartsguy.com/CLAMP-CUSHIONED-58_p_14700.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG07618.jpg) | `verifie-nsn-5340-00-088-1254.jpg` |
| `5306011319825` | 5306-01-131-9825 | Parça — Mekanik — M113 A1, A2, A3 / M577 A2 / M901 | NSN | [page](https://www.nsnlookup.com/fsg-53/fsc-5306/us/5306-01-131-9825-bolt-machine-5306011319825-011319825-20179-5306pl0883157-ms35764-1435) | [image](https://image.nsnlookup.com/nsn/600/5306-01-131-9825-bolt-machine-5306011319825-011319825-01.webp) | `verifie-nsn-5306-01-131-9825.jpg` |
| `5306011652425` | 5306-01-165-2425 | BOLT,MACHINE | P/N 14025526 | [page](https://www.gmpartsgiant.com/parts/gm-bolt-14025526.html) | [image](https://www.gmpartsgiant.com/resources/encry/part-picture/gpg/large/351f2d47cd8534a358a2f975ec18d8ee/0ba44176342562f1994a18faa9bd5ae6.png) | `verifie-nsn-5306-01-165-2425.jpg` |
| `5306012736333` | 5306-01-273-6333 | ROD,THREADED END | NSN | [page](https://comtac.parts/products/rod-parking-brake-52-m998-hummer-5306-01-273-6333-r12341895-5596803) | [image](https://comtac.parts/cdn/shop/products/57_b6e21e8b-e104-4f2a-a3e6-0f0fb845f00e.jpg?v=1579286495&width=1445) | `verifie-nsn-5306-01-273-6333.jpg` |
| `5306014382320` | 5306-01-438-2320 | BOLT,MACHINE | NSN | [page](https://www.hummerpartsguy.com/BOLT-BEARING-CAP-INBOARD-M12-175-X-101MM-OEM_p_983.html) | [image](https://www.hummerpartsguy.com/assets/images/product_images/v2015/HPG00983.jpg) | `verifie-nsn-5306-01-438-2320.jpg` |
| `5315123229837` | 5315-12-322-9837 | PIN | P/N 6010520674 | [page](https://www.pelicanparts.com/More_Info/6010520674.htm?pn=601-052-06-74-MBZ) | [image](https://cdn1.pelicanparts.com/catalog/images/SuperStock/601-052-06-74-MBZ.jpg) | `verifie-nsn-5315-12-322-9837.jpg` |
| `5315123557571` | 5315-12-355-7571 | PIN | P/N 6060520574 | [page](https://www.pelicanparts.com/More_Info/6060520574.htm?pn=606-052-05-74-MBZ) | [image](https://cdn6.pelicanparts.com/catalog/images/SuperStock/606-052-05-74-MBZ_1.jpg) | `verifie-nsn-5315-12-355-7571.jpg` |
| `5325121910547` | 5325-12-191-0547 | Parça — Mekanik — M/S 290GD | P/N 1169972981 | [page](https://parts.theslshop.com/mercedes-benz-rubber-grommet-for-air-pipes-and-wiring-loom-1169972981/) | [image](https://cdn11.bigcommerce.com/s-d54b7b2qa2/images/stencil/1280x1280/products/11204/94687/mercedes-benz-rubber-grommet-for-air-pipes-and-wiring-loom-1169972981__39117.1779428747.jpg?c=1) | `verifie-nsn-5325-12-191-0547.jpg` |
| `5330006318125` | 5330-00-631-8125 | GASKET | P/N 7710032 | [page](https://www.trodo.com/thermostat-housing-kamoka-7710032) | [image](https://picdn.trodo.com/media/m2_catalog_cache/1440x1440/TecDoc/185/172/00/7710032_a.jpg) | `verifie-nsn-5330-00-631-8125.jpg` |
| `5330011959049` | 5330-01-195-9049 | SEAL,NONMETALLIC STRIP | NSN | [page](https://secoparts.net/products/hmmwv-m998-12339619-1-seal-cargo-shell-to-wheelhouse-lh-5583155-5330-01-195-9049) | [image](https://secoparts.net/cdn/shop/files/57_8b168c12-5a90-4a2b-9a7d-545aa1299032.jpg?v=1730985253&width=1445) | `verifie-nsn-5330-01-195-9049.jpg` |
| `5330013015144` | 5330-01-301-5144 | Parça — Mekanik — M/S 290GD | P/N 6010110108 | [page](https://www.pelicanparts.com/More_Info/6010110108.htm?pn=601-011-01-08-M22) | [image](https://cdn1.pelicanparts.com/catalog/images/SuperStock/601-011-01-08-MBZ_1.jpg) | `verifie-nsn-5330-01-301-5144.jpg` |
| `5330014763866` | 5330-01-476-3866 | GASKET 6.5 LITER | P/N 12553488 | [page](https://dpequip.net/shop/hmmwv-parts-m1167-m1165-m1165-m1152-m1151/12553488-genuine-gm-water-pump-gasket/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/14012324/12553488-Genuine-GM-Water-Pump-Gasket-391225533170-1024x587.jpg) | `verifie-nsn-5330-01-476-3866.jpg` |
| `5330121465349` | 5330-12-146-5349 | Parça — Mekanik — M/S 290GD | P/N 007603027101 | [page](https://www.pelicanparts.com/More_Info/007603027101.htm?pn=007603-027101-M131) | [image](https://cdn7.pelicanparts.com/catalog/images/Connect-Images/007603027101-M131.jpg) | `verifie-nsn-5330-12-146-5349.jpg` |
| `5330123223901` | 5330-12-322-3901 | Parça — Mekanik — M/S 290GD | P/N 4607270830 | [page](https://expedition-imports.com/door-seal-4607270830/) | [image](https://cdn11.bigcommerce.com/s-6c8xbvj22t/images/stencil/1280x1280/products/21623/15439/4607270830__97469.1675878154.jpg?c=1) | `verifie-nsn-5330-12-322-3901.jpg` |
| `5331011830971` | 5331-01-183-0971 | O-RING | NSN | [page](https://dpequip.net/shop/hmmwv-parts-m1167-m1165-m1165-m1152-m1151/5331-01-183-0971-qty-10-m83461-1-236-o-ring-ams-p-83461-1-mil-p-83461-1/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/13191653/5331-01-183-0971-Qty-10-M834611-236-O-Ring-AMS-P-834611-MIL-P-834611-392445364255-510x500.jpg) | `verifie-nsn-5331-01-183-0971.jpg` |
| `5331123556067` | 5331-12-355-6067 | O-RING | P/N 6069971545 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-rubber-ring-6069971545/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2024/01/6069971545-600x620.jpg) | `verifie-nsn-5331-12-355-6067.jpg` |
| `5331123556085` | 5331-12-355-6085 | Parça — Mekanik — M/S 290GDT | P/N 6069971045 | [page](https://www.autohausaz.com/pn/VZ-6069971045) | [image](https://www.autohausaz.com/images/VZ-6069971045.jpg) | `verifie-nsn-5331-12-355-6085.jpg` |
| `5340123234429` | 5340-12-323-4429 | Parça — Mekanik — M/S 290GD | P/N 6019970172 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-fitting-6019970172/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2024/01/6019970172.jpg) | `verifie-nsn-5340-12-323-4429.jpg` |
| `5340123551420` | 5340-12-355-1420 | PLUG,PROTECTIVE | P/N 4609970235 | [page](https://www.ecstuning.com/b-genuine-mercedes-benz-parts/plug/4609970235/) | [image](https://assets.ecstuning.com/product_library/1725991_x600.jpg) | `verifie-nsn-5340-12-355-1420.jpg` |
| `5340123561450` | 5340-12-356-1450 | Parça — Mekanik — M/S 290GD | P/N 6010706424 | [page](https://www.ecstuning.com/b-genuine-mercedes-benz-parts/bearing-brac/6010706424/) | [image](https://assets.ecstuning.com/product_library/1598248_x800.jpg) | `verifie-nsn-5340-12-356-1450.jpg` |
| `5360006799190` | 5360-00-679-9190 | Parça — Mekanik — M109 A1, A2 / M110 A1, A2 | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/5360-00-679-9190-qty-24-leaf-spring-tacom-8756881-8756881-rev-h-spring-leaf-m113a1-m113a2-m113a3-bfvs/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/13214217/P5100093.jpg) | `verifie-nsn-5360-00-679-9190.jpg` |
| `5930121780069` | 5930-12-178-0069 | SCHALTVORRICHTUNG | NSN | [page](https://kkairis.com/product/schaltvorrichtung-nsn-5930-121-178-0069/) | [image](https://kkairis.com/wp-content/uploads/2020/12/5930-12-178-0069-600x338.jpg) | `verifie-nsn-5930-12-178-0069.jpg` |
| `5930123552673` | 5930-12-355-2673 | SWITCH,ROTARY | P/N 0005456606 | [page](http://www.departs.gr/products/parts/vehicles/mercedes-benz/mercedes-benz-290gdt/διακόπτης-0005456606-mercedes-benz-en.html) | [image](http://www.departs.gr/images/watermarked/1/detailed/2/A0005456606.jpg) | `verifie-nsn-5930-12-355-2673.jpg` |
| `5930123552937` | 5930-12-355-2937 | Parça — Elektromekanik — M/S 290GD | P/N 0015450109 | [page](https://www.autohausaz.com/pn/FC-0015450109) | [image](https://www.autohausaz.com/images/FC-0015450109.jpg) | `verifie-nsn-5930-12-355-2937.jpg` |
| `5935010998354` | 5935-01-099-8354 | HRCL 85JV2 5935 01 099 8354 SOKET TAKILABILIR ELEKTRONIK BILESENLER | NSN | [page](https://www.secretguardian.com/product/hrcl-85jv2-5935-01-099-8354-socketplug-in-electronic-components/) | [image](https://www.secretguardian.com/wp-content/uploads/2021/09/1612286735-hrcl-85jv2-5935-01-099-8354-socket-plug-in-electronic-components.jpg) | `verifie-nsn-5935-01-099-8354.jpg` |
| `5945011903559` | 5945-01-190-3559 | SOLENOID,ELECTRICAL | NSN | [page](https://us-army-sale.de/products/magnetspule-kaltlaufregelung-hmmwv) | [image](https://us-army-sale.de/cdn/shop/files/IMGP0643.jpg?v=1774166400&width=1946) | `verifie-nsn-5945-01-190-3559.jpg` |
| `5LGA5YMHCU` | 2910-00-125-5601 | FILTER ELEMENT | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/new-cummins-usa-filter-w-drain-ff5031-2910-00-125-5601-fits-onan-122-0326-11671506-2-11671506-63821707555902/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/13203749/P2230062.jpg) | `verifie-nsn-2910-00-125-5601.jpg` |
| `6022031082` | 6022-03-108-1082 | Parça — Mekanik — M/S 290GDT | P/N 6022031082 | [page](https://www.wagenparts.eu/mercedes-benz/otros-modelos/11546/tubo-flexible-de-termostato-de-combustible-original-mercedes-benz-e-clase-w210-a6022031082) | [image](https://www.wagenparts.eu/media/image/3d/a6/24/WGN-A6022031082-1.png) | `verifie-nsn-6022-03-108-1082.jpg` |
| `6680123309627` | 6680-12-330-9627 | FUEL TRANSMITTER | P/N 0095420717 | [page](https://modelautomotiveparts.com/product/mercedes-benz-genuine-sender-unit-a0095420717/) | [image](https://modelautomotiveparts.com/wp-content/uploads/2025/12/0095420717.jpg) | `verifie-nsn-6680-12-330-9627.jpg` |
| `9QVCKH8LNP` | 5930-12-157-1306 | PRESSURE SWITCH | NSN | [page](https://tekom.com.tr/en/product/sender-oil-pressure1-barnsn-5930-12-157-1306/) | [image](https://tekom.com.tr/wp-content/uploads/2023/11/5930-510x362.jpg) | `verifie-nsn-5930-12-157-1306.jpg` |
| `BEYG253R6W` | 5935-00-184-6707 | Parça — Elektromekanik — Diğer Ürünler | NSN | [page](https://www.ebay.com/itm/194417577518) | [image](https://i.ebayimg.com/images/g/CIkAAOSwi7thXHzo/s-l400.jpg) | `verifie-nsn-5935-00-184-6707.jpg` |
| `BPXMZCBADN` | 4010-01-423-0892 | SINGLE LEG CHAIN ASSEMBLY | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/12420540-4010-01-423-0892-chain-assembly-single-leg/) | [image](https://media.dpequip.net/wp-content/uploads/2024/05/21061344/P5211038.jpg) | `verifie-nsn-4010-01-423-0892.jpg` |
| `C42NZXP4CU` | 6110-01-259-0267 | REGÜLATÖR,GERİLİM (650 Amp) | NSN | [page](https://www.ebay.com/itm/366543240396) | [image](https://i.ebayimg.com/images/g/OfQAAeSwBGxqVuZR/s-l1600.jpg) | `verifie-nsn-6110-01-259-0267.jpg` |
| `C9P2R5QQGY` | 5945-00-463-2906 | M5757 23 004 NSN 5945 00 463 2906 ROLE ELEKTROMANYETIK | NSN | [page](https://www.secretguardian.com/product/m5757-23-004-5945-00-463-2906-relayelectromagnetic/) | [image](https://www.secretguardian.com/wp-content/uploads/2021/09/1612283213-m5757-23-004-5945-00-463-2906-relay-electromagnetic.jpg) | `verifie-nsn-5945-00-463-2906.jpg` |
| `CP2PBW1RS3` | 5945-00-066-3984 | FLASHER THERMAL SOLID-STATE | NSN | [page](https://www.ebay.com/itm/175766470579) | [image](https://i.ebayimg.com/images/g/vOYAAOSwcl1khQ1r/s-l1600.jpg) | `verifie-nsn-5945-00-066-3984.jpg` |
| `DQTBV693FZ` | 2530-01-524-9460 | DIRT AND LIQUID DEFLECTOR | NSN | [page](https://www.ebay.com/itm/353653854793) | [image](https://i.ebayimg.com/images/g/2WsAAOSwyABhMDdT/s-l400.jpg) | `verifie-nsn-2530-01-524-9460.jpg` |
| `FV5SB6TYPZ` | 5342-00-857-1424 | CRADLE CLIP | NSN | [page](https://www.alpardefence.com/urun/clip-cradle) | [image](https://www.alpardefence.com/idea/ha/61/myassets/products/148/5342-00-857-1424-8763397-clip-cradle.jpg?revision=1699162746) | `verifie-nsn-5342-00-857-1424.jpg` |
| `FXQ4SE4FUL` | 6220-01-284-2709 | CLEARANCE MARKER LIGHT | NSN | [page](https://www.ebay.com/itm/365293817524) | [image](https://i.ebayimg.com/images/g/HmAAAOSwtO1nYwOl/s-l1600.jpg) | `verifie-nsn-6220-01-284-2709.jpg` |
| `GGCA1K64NG` | 2910-00-125-5600 | FLUID FILTER ELEMENT | NSN | [page](https://www.nsnlookup.com/fsg-29/fsc-2910/us/2910-00-125-5600-filter-element-fluid-fuel-2910001255600-001255600-11671506-122-0325-122-325-122325-122b325-2910001255600-f50229-ff5032-p1115-per-229f) | [image](https://image.nsnlookup.com/nsn/600/2910-00-125-5600-filter-element-fluid-2910001255600-001255600-01.webp) | `verifie-nsn-2910-00-125-5600.jpg` |
| `KFB7A6VDRR` | 2590-01-539-2857 | VEHICULAR COMPONENTS BRACKET | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/2590-01-539-2857-12664366-2-12658922-2-12468623-2-3754654-bracket/) | [image](https://media.dpequip.net/wp-content/uploads/2024/03/13185644/PB210089.jpg) | `verifie-nsn-2590-01-539-2857.jpg` |
| `N283HTFDYZ` | 3110-00-812-7805 | ANNULAR BALL BEARING | NSN | [page](https://www.ebay.com/itm/176599579779) | [image](https://i.ebayimg.com/images/g/q4sAAOSwtIFm9z7C/s-l400.jpg) | `verifie-nsn-3110-00-812-7805.jpg` |
| `QAHA4WD5D3` | 1240-01-149-8302 | LAZER UZUNLUK ÖLÇÜM CİHAZI ALT SİSTEMİ | NSN | [page](https://www.secretguardian.com/product/19200-12272900-2/) | [image](https://www.secretguardian.com/wp-content/uploads/2021/09/1580215659-19200-12272900.png) | `verifie-nsn-1240-01-149-8302.jpg` |
| `U9B3GCXJ5U` | 3030-01-121-5668 | V BELT | NSN | [page](https://www.nsnlookup.com/fsg-30/fsc-3030/us/3030-01-121-5668-belt-3030011215668-011215668-3030011215668-4180368) | [image](https://image.nsnlookup.com/nsn/600/3030-01-121-5668-belt-3030011215668-011215668-01.webp) | `verifie-nsn-3030-01-121-5668.jpg` |
| `UKJCX4FY39` | 6110-00-467-4000 | Voltage Regulator M48-M60 () | NSN | [page](https://tekom.com.tr/en/product/voltage-regulator-m48-m60-nsn-6110-00-467-4000/) | [image](https://tekom.com.tr/wp-content/uploads/2023/07/6110-00-0467-4000-TK-02-0901914-VOLTAJ-REGULATORU.png) | `verifie-nsn-6110-00-467-4000.jpg` |
| `XDT8P4QC1T` | 2920-01-555-8620 | REGULATOR,ENGINE | NSN | [page](https://dpequip.net/shop/military-vehicle-parts/2920-01-555-8620-n3232-voltage-regulator/) | [image](https://media.dpequip.net/wp-content/uploads/2025/12/02112342/N3232-1-e1764697094425.jpg) | `verifie-nsn-2920-01-555-8620.jpg` |
| `XQEC8FRRR4` | 5935-00-115-2306 | ELECTRICAL PLUG CONNECTOR | NSN | [page](https://www.nsnlookup.com/fsg-59/fsc-5935/us/5935-00-115-2306-connector-plug-electrical-5935001152306-001152306-0700386-10502464-2ck461-2kp505-7982736-ms27142-ms27142) | [image](https://image.nsnlookup.com/nsn/600/5935-00-115-2306-connector-plug-electrical-5935001152306-001152306-11.webp) | `verifie-nsn-5935-00-115-2306.jpg` |

## Corrections du 23 décembre 2026 (migration 0084)

Un lot parallèle a publié 26 photos `/images/products/bing-<code>.jpg` (dont 12 recouvrent les 119 fiches ci-dessus). Après contrôle visuel de ces 26 images :

- **3 photos retirées** (`image_key = NULL`, le visuel de famille réapparaît) :
  - `3TDHVRY1H4` (2510-01-488-5554, LEAF SPRING ASSEMBLY) : l’image est le logo MES SAVUNMA, pas la pièce ;
  - `4210010780925` (4210-01-078-0925, RESISTOR,FIXED,FILM) : l’image est une bouteille sans rapport ;
  - `H18REHN3D8` (4820-01-573-8265, VALVE,LINEAR,DIRECTIONAL CONTROL) : l’étiquette visible sur la photo porte un autre NSN (4820-01-170-2380).
- **1 photo remplacée** par la photo vérifiée de la même fiche : `4720123287841` (4720-12-328-7841) — l’image `bing-` montrait un solénoïde RE526570 alors que la fiche est une conduite P/N 0019978152 ;
- **1 code corrigé** : la migration 0083 portait `5315123577571` au lieu de `5315123557571` (NSN 5315-12-355-7571) ; la photo vérifiée est maintenant reliée à la bonne fiche.

Bilan au 23 décembre 2026 (avant les compléments du 24 décembre) :

| Point | Nombre |
|---|---|
| Fiches actives | 5 395 |
| Avec photo (`image_key` non vide) | 3 761 |
| Sans photo | 1 634 |
| … dont avec un NSN | 277 |
| … dont sans NSN exploitable | 1 357 |

Photos ajoutées par cette campagne : 130 fiches (119 `verifie-nsn-*` + 22 `bing-*` retenues sur les 26, moins les recoupements et les remplacements).

## Répartition du travail — 24 décembre 2026

### Travail demandé (Buffy)

- **16 photos vérifiées à l'œil** (9 Bing, 7 WBParts), rattachées par la migration `0090_photos_catalogue_verifiees.sql` (commit `8bcea1f`). Sources ci-dessous.
- **10 photos vérifiées à l'œil** issues des pages RFQ WBParts, rattachées par la migration `0092_photos_wbparts_nsn.sql` (commit `e4db0c5`, section suivante).
- **Nettoyage** de 15 images non référencées (4 `bing-*` + 11 `verifie-nsn-*`, commit `8a56bf4`).
- **Migration `0093_retirer_kkairis_non_verifiees.sql`** : retrait des 39 correspondances Kkairis non vérifiées à l'œil (voir ci-dessous).
- **Solution fiches sans NSN** : `docs/solution-fiches-sans-nsn.md` et script `scripts/recherche-nsn-par-pn.mjs`.
- **Recherche nsnlookup P/N → NSN terminée le 25 décembre 2026** : 1 306 fiches sans NSN interrogées, 1 166 avec au moins un NSN candidat, 583 avec un seul candidat, 231 avec une photo candidate. Résultat dans `docs/photos-nsnlookup-pn-a-valider.json`. Aucune écriture en base. Détail dans `docs/solution-fiches-sans-nsn.md`.

#### Les 16 photos du 24 décembre (migration 0090)

| Code | NSN | P/N | Image | Origine | Source |
|---|---|---|---|---|---|
| 0035452705 | — | 0035452705 | `verifie-code-0035452705.jpg` | web-recherche-verifiee | https://modelautomotiveparts.com/product/mercedes-benz-genuine-relay-0035452705/ |
| 2520012126642 | 2520-01-212-6642 | 12300852, 8629531 | `verifie-nsn-2520-01-212-6642.jpg` | web-recherche-verifiee | https://assets-global.website-files.com/5ce57c31ce3f6b82882fdf15/5d83974f9801ce5804d5b759_RB19871_a.jpeg |
| 2530011797590 | 2530-01-179-7590 | 5582538, 2771301, 2771302 | `verifie-nsn-2530-01-179-7590.jpg` | web-recherche-verifiee | https://www.hummerpartsguy.com/ |
| 2815014750825 | 2815-01-475-0825 | 12556342, 12559796, 5716380, 12564768, 5715339 | `verifie-nsn-2815-01-475-0825.jpg` | web-recherche-verifiee | https://www.hummerpartsguy.com/ |
| 3040012127616 | 3040-01-212-7616 | — | `verifie-nsn-3040-01-212-7616.jpg` | web-recherche-verifiee | https://www.hummerpartsguy.com/ |
| 3120011528200 | 3120-01-152-8200 | 14048455 | `verifie-nsn-3120-01-152-8200.jpg` | web-recherche-verifiee | https://sc01.alicdn.com/kf/A76bbc791413a40c69fc64cdaae981aabJ.jpg |
| 4710011859665 | 4710-01-185-9665 | 12338300, 5578918 | `verifie-nsn-4710-01-185-9665.jpg` | web-recherche-verifiee | https://i.ebayimg.com/images/g/bFMAAOSw9GhYZB6d/s-l1600.jpg |
| 4730001506118 | 4730-00-150-6118 | 11663000 | `verifie-nsn-4730-00-150-6118.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/4730-00-150-6118.html |
| 4820008327013 | 4820-00-832-7013 | 8327013 | `verifie-nsn-4820-00-832-7013.jpg` | web-recherche-verifiee | https://s.turbifycdn.com/aah/yhst-59523690850641/transmission-poppet-air-control-valve-for-m809-m39-series-8327013-26.jpg |
| 4820014560168 | 4820-01-456-0168 | 12469460, RCSK18136 | `verifie-nsn-4820-01-456-0168.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/4820-01-456-0168.html |
| 5330013788646 | 5330-01-378-8646 | 12514591 | `verifie-nsn-5330-01-378-8646.jpg` | web-recherche-verifiee | https://i.ebayimg.com/images/g/AKkAAOSwluZl4P4Z/s-l400.jpg |
| 5331011074950 | 5331-01-107-4950 | 10163380, AMS-P-83461/1, MIL-P-83461/1 | `verifie-nsn-5331-01-107-4950.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/5331-01-107-4950.html |
| 6680007320561 | 6680-00-732-0561 | 1747920, 7320561, MS51071-5 | `verifie-nsn-6680-00-732-0561.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/6680-00-732-0561.html |
| B79Q8SFY9N | 5310-00-809-4058 | — | `verifie-nsn-5310-00-809-4058.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/5310-00-809-4058.html |
| C7R9LPR1F1 | 5935-00-115-2307 | — | `verifie-nsn-5935-00-115-2307.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/5935-00-115-2307.html |
| STK-SVCQ562K | — | MS35308-365, 5311097 | `verifie-code-STK-SVCQ562K.jpg` | web-recherche-verifiee | https://www.wbparts.com/rfq/5305-00-801-5747.html |

### Agent parallèle (MES Agent)

- 26 photos Bing (commit `688f5c1`), lot de 60 + 14 photos Bing (commits `cb7daad`, `2519d85`).
- Migration `0085_catalogue_m109_valves.sql` (deux composants M109) et 114 noms français en majuscules (`a9937ce`).
- **Migration `0090`** : 39 correspondances Kkairis ajoutées par simple rapprochement NSN/P/N, sans contrôle visuel. Elles sont retirées par la migration `0093` (`image_key = NULL`). Les photos Kkairis restent dans le dépôt.
- **Migration `0091_repair_missing_product_image_files.sql`** : 135 clés `web-nsn-*` sans fichier remises à NULL, 1 clé remplacée par la photo Kkairis du même NSN.
- **Migrations `0094` (`7a65197`, 94 fiches) et `0095` (`a0cc736`, 92 fiches)** : 186 fiches reçoivent un NSN et une photo nsnlookup, pris dans le résultat de la recherche P/N → NSN ci-dessus. 153 fiches ont un seul NSN à P/N exact ; 27 fiches ont plusieurs NSN à P/N exact et le NSN qui a une photo a été retenu ; 6 fiches n'ont pas de P/N exact sur le NSN retenu. Ces 33 fiches sont à contrôler à l'œil ou à retirer. Contrôle visuel non tracé.
- Autres commits : `a41ef04` (fiche des migrations à rejouer en production), `8548803` (checklist de mise en production).
- Listes fournisseurs `fiches-a-demander-fournisseurs-1736.csv` : établies avant les migrations 0092 et 0093.

Les **96 anciens rapprochements Bing** ne sont rattachés à aucune fiche (images écartées après contrôle, fichiers toujours dans le dépôt).

### Chiffres actuels (base locale, 25 décembre 2026, après migration 0095)

| Point | Nombre |
|---|---|
| Fiches actives | 5 397 |
| Avec photo (`image_key` non vide) | 3 818 |
| Sans photo | 1 579 |
| … dont avec un NSN | 398 |
| … dont sans NSN | 1 181 |

Ces chiffres datent du commit `a0cc736`. L'agent parallèle peut ajouter d'autres lots nsnlookup : revérifier la base avant de citer un chiffre.

Les anciens chiffres ne sont plus la référence : 1 765 (après 0093, avant 0094 et 0095), 1 736 (après 0091, comptait les 39 correspondances Kkairis non vérifiées), 1 726 (avant 0093), 1 634 (23 décembre, comptait 135 clés sans fichier).

## Travail Buffy — 10 photos WBParts (migration 0092)

Passage sur les 235 fiches sans photo qui ont un NSN : la page RFQ de WBParts
(`https://www.wbparts.com/rfq/<NSN>.html`) est ouverte pour chaque NSN. Retenues
seulement les photos dont le nom de fichier ou la légende imprimée porte le NSN
exact de la fiche ; 10 photos sur 10 fiches vérifiées à l'œil (1 rejetée :
photo d'une autre pièce, NSN imprimé différent). Photos passées par la charte
(carré 760 px, fond commun, filigrane Semel).

| Code | NSN | Image | Page | Clé |
|---|---|---|---|---|
| `2920010112816` | `2920-01-011-2816` | [image](https://www.wbparts.com/icvimages/KIT-231_2920-01-011-2816_340569.jpg) | [page](https://www.wbparts.com/rfq/2920-01-011-2816.html) | `verifie-nsn-2920-01-011-2816.jpg` |
| `3LNNMSWJF3` | `5305-00-889-3001` | [image](https://www.wbparts.com/icvimages/MS35206-231_5305-00-889-3001_263523.jpg) | [page](https://www.wbparts.com/rfq/5305-00-889-3001.html) | `verifie-nsn-5305-00-889-3001.jpg` |
| `6QN2W3UNA9` | `2540-01-453-6945` | [image](https://www.wbparts.com/icvimages/12421395_2540-01-453-6945_277350.jpg) | [page](https://www.wbparts.com/rfq/2540-01-453-6945.html) | `verifie-nsn-2540-01-453-6945.jpg` |
| `8KU1NR333P` | `2815-00-150-7405` | [image](https://www.wbparts.com/icvimages/10951304_2815-00-150-7405_592845.jpg) | [page](https://www.wbparts.com/rfq/2815-00-150-7405.html) | `verifie-nsn-2815-00-150-7405.jpg` |
| `93H5ANP5ZD` | `5310-00-660-3381` | [image](https://www.wbparts.com/icvimages/MS21083N5_5310-00-660-3381_317123.jpg) | [page](https://www.wbparts.com/rfq/5310-00-660-3381.html) | `verifie-nsn-5310-00-660-3381.jpg` |
| `QDASYRWX17` | `2910-01-037-4984` | [image](https://www.wbparts.com/icvimages/10912452-2_2910-01-037-4984_592379.jpg) | [page](https://www.wbparts.com/rfq/2910-01-037-4984.html) | `verifie-nsn-2910-01-037-4984.jpg` |
| `QQBCCTTLSD` | `5935-01-016-8330` | [image](https://www.wbparts.com/icvimages/8395481-1_5935-01-016-8330_622032.jpg) | [page](https://www.wbparts.com/rfq/5935-01-016-8330.html) | `verifie-nsn-5935-01-016-8330.jpg` |
| `STK-FU991Y2M` | `4820-01-308-1858` | [image](https://www.wbparts.com/icvimages/9376467-1_4820-01-308-1858_5415.jpg) | [page](https://www.wbparts.com/rfq/4820-01-308-1858.html) | `verifie-nsn-4820-01-308-1858.jpg` |
| `WXAD8R7F2B` | `6250-00-563-4462` | [image](https://www.wbparts.com/icvimages/6250-00-563-4462_1088028.jpg) | [page](https://www.wbparts.com/rfq/6250-00-563-4462.html) | `verifie-nsn-6250-00-563-4462.jpg` |
| `ZGX5BVUSHJ` | `5310-00-682-5930` | [image](https://www.wbparts.com/icvimages/MS35340-44_5310-00-682-5930_745277.jpg) | [page](https://www.wbparts.com/rfq/5310-00-682-5930.html) | `verifie-nsn-5310-00-682-5930.jpg` |

Chiffres au 25 décembre 2026 après la migration `0104_photos_wbparts_verifiees_25dec.sql` :
**5 457 fiches actives**, 3 883 avec photo, **1 574 sans photo** : 393 avec un
NSN, 1 181 sans NSN.

## Travail Buffy — recherche WBParts (25 décembre 2026)

Script `scripts/recherche-wbparts-images.mjs` (sans écriture en base) :
pages RFQ WBParts pour les 400 fiches sans photo avec un NSN (terminé : 391
pages existantes, 16 fiches avec au moins une photo de ce NSN) et recherche
par P/N pour les 1 181 fiches sans NSN (en cours, `--reprendre`). Résultat à
contrôler à l'œil dans `docs/photos-wbparts-a-valider.json` ; méthode et règles
dans `docs/photos-wbparts-a-valider.md`. Inspiration d'interface tirée de
WBParts : `docs/inspiration-wbparts.md`.

### 7 photos WBParts vérifiées à l'œil (migration 0104)

Photo téléchargée depuis la page RFQ du même NSN, puis passée par
`scripts/python/visuel_upload.py`. Colonne `image_key` :
`/images/products/verifie-nsn-<NSN>.jpg`.

| Code | NSN | Nom | Image WBParts | Page |
|---|---|---|---|---|
| `5945007687083` | 5945-00-768-7083 | ELECTROMAGNETIC RELAY | `7700026-1_5945-00-768-7083_266180.jpg` | https://www.wbparts.com/rfq/5945-00-768-7083.html |
| `6YS2PWS58V` | 6615-01-010-3272 | RATE GYROSCOPE | `11608336_6615-01-010-3272_612226.jpg` | https://www.wbparts.com/rfq/6615-01-010-3272.html |
| `7ADC8TBFT1` | 5310-00-584-5272 | LOCK WASHER | `MS35338-48_5310-00-584-5272_346655.jpg` | https://www.wbparts.com/rfq/5310-00-584-5272.html |
| `D8NYZFACT5` | 1015-01-006-0620 | TOROID ASSEMBLY | `11608311_1015-01-006-0620_661692.jpg` | https://www.wbparts.com/rfq/1015-01-006-0620.html |
| `HGPDSUE4C1` | 5330-00-570-4060 | PLAIN ENCASED SEAL | `10942893_5330-00-570-4060_420770.jpg` | https://www.wbparts.com/rfq/5330-00-570-4060.html |
| `M1KX35KUXL` | 2530-01-360-6198 | BRAKE PNEUMATIC VALVE | `599827_2530-01-360-6198_293027.jpg` | https://www.wbparts.com/rfq/2530-01-360-6198.html |
| `P1TGDA7B4S` | 5975-00-752-2746 | ELECTRICAL CONDUIT COUPLING NUT | `8395482_5975-00-752-2746_191695.jpg` | https://www.wbparts.com/rfq/5975-00-752-2746.html |

Rejetées à l'œil parmi les 16 fiches avec photo : `163K5S4DZ9` (image
corrompue), `5965000433463` (étiquette seule), `8PB2D7UMH1` (carton vide),
`WLDA6FAJXC` (vrac de vis de tailles mêlées). Photos d'emballage (sachets,
cartons) non retenues pour l'instant : `21HP2Q47FJ`, `32YT7XTKSX`,
`5315006165526`, `5330007061238`, `A93UCQA1EA`.

## 23 photos WBParts mode P/N (migration 0109, 25 déc. 2026)
Photos WBParts retenues par correspondance P/N exacte (`pnExact`), contrôlées à l'œil, passées par `visuel_upload.py`, publiées par `drizzle/migrations/0109_wbparts_pn_photos_25dec.sql` (23 fiches actives sans photo, `image_key` vide exigé).
| Code | NSN | Fichier |
|---|---|---|
| `5330007061238` | 5330-00-706-1238 | `verifie-nsn-5330-00-706-1238.jpg` |
| `STK-1ZVXXUE4` | — (code seul) | `verifie-code-STK-1ZVXXUE4.jpg` |
| `STK-3C6DCIYO` | 2540-01-319-9002 | `verifie-nsn-2540-01-319-9002.jpg` |
| `STK-8JW2KT1A` | 4140-01-406-8167 | `verifie-nsn-4140-01-406-8167.jpg` |
| `STK-9ACZ7CX7` | 2520-01-134-1839 | `verifie-nsn-2520-01-134-1839.jpg` |
| `STK-9OMUXJO3` | 5355-01-080-3248 | `verifie-nsn-5355-01-080-3248.jpg` |
| `STK-CKGZBIZ9` | 5330-00-740-9550 | `verifie-nsn-5330-00-740-9550.jpg` |
| `STK-D11AUNLT` | 2815-00-427-0551 | `verifie-nsn-2815-00-427-0551.jpg` |
| `STK-DRPDH33D` | 4320-01-320-4744 | `verifie-nsn-4320-01-320-4744.jpg` |
| `STK-DXFBAKOP` | 8125-01-082-9697 | `verifie-nsn-8125-01-082-9697.jpg` |
| `STK-FKQBGHMU` | 5930-00-296-6319 | `verifie-nsn-5930-00-296-6319.jpg` |
| `STK-H3GGRXNI` | 4720-01-121-7749 | `verifie-nsn-4720-01-121-7749.jpg` |
| `STK-HHM3IUYJ` | 6150-01-022-6004 | `verifie-nsn-6150-01-022-6004.jpg` |
| `STK-JRH566RJ` | 9150-00-935-4018 | `verifie-nsn-9150-00-935-4018.jpg` |
| `STK-K55N314V` | 2530-01-274-4457 | `verifie-nsn-2530-01-274-4457.jpg` |
| `STK-K62W45ZD` | 6680-01-109-3930 | `verifie-nsn-6680-01-109-3930.jpg` |
| `STK-L7YDYMCZ` | 2530-01-204-2583 | `verifie-nsn-2530-01-204-2583.jpg` |
| `STK-L94SWL20` | 5930-01-491-9893 | `verifie-nsn-5930-01-491-9893.jpg` |
| `STK-PINVRUQG` | 4910-01-038-2820 | `verifie-nsn-4910-01-038-2820.jpg` |
| `STK-ROTYLFWI` | 1290-00-891-9999 | `verifie-nsn-1290-00-891-9999.jpg` |
| `STK-VEBBZAGW` | 5940-00-549-6583 | `verifie-nsn-5940-00-549-6583.jpg` |
| `STK-WGC3HO7K` | 4820-01-056-1116 | `verifie-nsn-4820-01-056-1116.jpg` |
| `STK-HP8OWSNG` | 6615-01-010-3272 | `verifie-nsn-6615-01-010-3272.jpg` |

## 7 photos WBParts mode P/N — complément (migration 0119, 26 déc. 2026)
Candidats `pnExact` restants du relevé P/N, contrôlés à l'œil, passés par `visuel_upload.py`, publiés par `drizzle/migrations/0119_wbparts_pn_photos_26dec.sql` (7 fiches actives sans photo, `image_key` vide exigé).
| Code | NSN | Désignation | Fichier |
|---|---|---|---|
| `STK-SPRMXZRB` | 4930-00-477-8276 | SEPARATOR,W / LIQUID FUEL WATER SEPARATOR | `verifie-nsn-4930-00-477-8276.jpg` |
| `STK-U2NT1IJX` | 6680-00-933-3600 | INDICATOR,L / LIQUID QUANTITY INDICATOR | `verifie-nsn-6680-00-933-3600.jpg` |
| `STK-WPCEXRL0` | 2510-01-321-1221 | SCREW PIN / LEAF SPRING ASSEMBLY SHACKLE | `verifie-nsn-2510-01-321-1221.jpg` |
| `STK-WQENCVIV` | 5140-00-473-6256 | BAG,TOOL / TOOL BAG | `verifie-nsn-5140-00-473-6256.jpg` |
| `STK-X88U2RZE` | 5930-00-126-2470 | SWITCH,SENS / SENSITIVE SWITCH | `verifie-nsn-5930-00-126-2470.jpg` |
| `STK-YMF70RR0` | 2530-01-243-1343 | PARTS KIT,R / AIR PRESSURE RELAY VALVE PARTS KIT | `verifie-nsn-2530-01-243-1343.jpg` |
| `STK-YP3E9TQG` | 2940-01-129-7473 | AIRCLEANER / INTAKE AIR CLEANER | `verifie-nsn-2940-01-129-7473.jpg` |
