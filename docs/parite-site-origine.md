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

## Identité officielle (mise à jour)

La raison sociale, le numéro fiscal, l'adresse et le NCAGE ont été alignés sur
les **documents officiels fournis par la société** : plaque fiscale du
28.11.2024 (Gelir İdaresi Başkanlığı) et fiche NCAGE TN127 du 20.11.2025.

| Champ | Ancien site | Officiel retenu |
|---|---|---|
| Raison sociale | MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ | SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ |
| Vergi no | 6191187066 | **6191302258** |
| NCAGE | TL832 | **TN127** |
| Adresse | Tatlıcak Mah. Mesnevi-1 Sk. A Blok No: 43 B | idem, complétée « Karatay / Konya, Türkiye » |

Appliqué par `drizzle/migrations/0034_identite_officielle.sql` (base) et par
`client/src/content/legal.ts` (pages). **MERSİS et sicil** ne figurent sur aucun
des deux documents : ils restent vides et ne s'affichent pas, plutôt que d'être
inventés.
