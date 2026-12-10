# Parité de contenu avec le site d'origine

Généré par `node scripts/parity-report.mjs` (issue #15). Chaque ligne est lue
dans le dépôt au moment du lancement : le rapport ne contient aucun chiffre saisi
à la main. Relancer le script après un import ou une modification de contenu.

**Résultat : 33/35 points conformes.**

| | Point | Attendu (site d'origine) | Constaté |
|---|---|---|---|
| ✅ | Références catalogue importées | 3 479 | 3529 |
| ✅ | Catégories de plateforme | 20 | 20 |
| ✅ | Fiches avec détails techniques | > 0 | 1780 |
| ✅ | Page /kurumsal/arge | TR + FR + AR + EN | 4 langue(s) |
| ✅ | Page /kurumsal/uretim | TR + FR + AR + EN | 4 langue(s) |
| ✅ | Page /kurumsal/tedarik | TR + FR + AR + EN | 4 langue(s) |
| ✅ | Page /kurumsal/sertifikalar | TR + FR + AR + EN | 4 langue(s) |
| ✅ | Page /kurumsal/referanslar | TR + FR + AR + EN | 4 langue(s) |
| ✅ | Page /yasal/mesafeli-satis-sozlesmesi | 9+ section(s), TR/FR/AR/EN | 9 section(s), 4 langue(s) |
| ✅ | Page /yasal/mesafeli-satis-sozlesmesi (EN) | 9 section(s) | 9 section(s) |
| ✅ | Page /yasal/kisisel-veriler-politikasi | 1+ section(s), TR/FR/AR/EN | 11 section(s), 4 langue(s) |
| ✅ | Page /yasal/kisisel-veriler-politikasi (EN) | 11 section(s) | 11 section(s) |
| ✅ | Page /yasal/gizlilik-ve-guvenlik | 1+ section(s), TR/FR/AR/EN | 6 section(s), 4 langue(s) |
| ✅ | Page /yasal/gizlilik-ve-guvenlik (EN) | 6 section(s) | 6 section(s) |
| ✅ | Page /yasal/iptal-ve-iade | 1+ section(s), TR/FR/AR/EN | 6 section(s), 4 langue(s) |
| ✅ | Page /yasal/iptal-ve-iade (EN) | 6 section(s) | 6 section(s) |
| ✅ | Raison sociale | SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ | présent |
| ✅ | Adresse | Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B | présent |
| ✅ | Téléphone | +90 532 345 18 74 | présent |
| ✅ | E-mail | info@semelsavunma.com | présent |
| ✅ | Vergi no | 6191302258 | présent |
| ✅ | NCAGE | TN127 | présent |
| ❌ | MERSİS | 0619118706600001 | à fournir (absent des documents) |
| ❌ | Sicil | 64584 | à fournir (absent des documents) |
| ✅ | WhatsApp | wa.me/<téléphone> | présent |
| ✅ | Lien Google Maps | présent | présent |
| ✅ | NSPA eProcurement | présent | présent |
| ✅ | Certificats ISO | 10 | 10 |
| ✅ | Logos de références | 10 | 10 |
| ✅ | Fichier médias iso-1.webp | présent | présent |
| ✅ | Fichier médias iso-10.webp | présent | présent |
| ✅ | Fichier médias brand-1.webp | présent | présent |
| ✅ | Fichier médias brand-10.webp | présent | présent |
| ✅ | Route /iade-ve-iptal-formu | présente | présente |
| ✅ | Route /iade-ve-iptal (pied de page d'origine) | présente | présente |

## Écarts connus, assumés

- Les **3 479 références** proviennent du relevé du site d'origine ; le code stock
  et le NSN sont repris tels quels, les désignations EN/RU retombent sur le TR
  quand le site n'en publie pas.
- Les **logos de références** ne sont pas légendés : le site d'origine n'en publie
  pas la liste, on n'invente donc aucun nom d'organisme.
- L'ancien numéro de téléphone et l'ancienne adresse (`Fevziçakmak Mah.`) des
  migrations historiques sont remplacés par ceux de la société (migration 0019) ;
  les seeds 0004 restent inchangés car une migration appliquée ne se réécrit pas.

## Traductions des valeurs techniques (INC et dates NSN)

Les fiches produit reprennent la nomenclature OTAN telle qu'elle figure dans la
base d'origine. Deux champs y étaient stockés en turc pour **toutes** les
références, quelle que soit la langue de la page :

| Champ | Exemple en base | Rendu EN | Rendu RU |
|---|---|---|---|
| Valeur INC | `60627 ( GÖVDE, MEKANİK TAHRİK )` | `60627 ( HOUSING, MECHANICAL DRIVE )` | `60627 ( Корпус, механический привод )` |
| Date d'attribution NSN | `15 NISAN 1974` | `15 April 1974` | `15 апреля 1974` |

Traitement retenu :

- `client/src/content/inc-translations.ts` porte la table de correspondance :
  **393 désignations INC** distinctes, chacune avec son équivalent anglais et
  russe. Le code INC (5 chiffres) n'est jamais modifié, seule la désignation
  l'est : un acheteur retrouve le même code qu'en turc.
- `translateTrDate()` traduit les dates NSN dans les quatre langues de contenu
  (fr, en, ru, ar) ; le turc garde la valeur d'origine.
- La traduction est appliquée **des deux côtés** : `client/src/pages/ProductDetail.tsx`
  pour l'affichage React, `server/seo.ts` pour le HTML rendu aux crawlers. Un
  moteur de recherche voit donc la même désignation qu'un visiteur.
- Aucune écriture en base : la valeur turque reste la référence, la traduction
  se fait au rendu. Corriger une désignation = une ligne dans la table.
- Hors périmètre (données d'origine, non traduites) : la description longue
  libre de quelques fiches (`—`) et le nom d'un fabricant, tous deux saisis en
  turc par l'import et propres à la fiche.
