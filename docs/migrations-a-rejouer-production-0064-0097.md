# Migrations 0064 → 0097 à rejouer en production

Fiche de mise en production, 24 décembre 2026. Les 30 migrations ci-dessous
sont appliquées **en local** et présentes dans `drizzle/migrations/` (journal
`meta/_journal.json` : 96 entrées, cohérent). Elles restent à rejouer sur la
base de production.

> Règle : **sauvegarde `pg_dump` avant toute chose**. Toutes les migrations
> d'ici portent l'en-tête `DATA-SAFETY-REVIEWED` quand elles touchent des
> données produit ; elles sont conditionnelles (code exact, valeur exacte) et
> ne suppriment aucune fiche.

## 1. Réglages et identité (0064)

| Migration | Effet |
|---|---|
| `0064_identite_mersis_sicil.sql` | écrit `company.mersis` et `company.sicil` dans `site_settings` (`ON CONFLICT DO NOTHING`, jamais d'écrasement) |

## 2. Noms et libellés du catalogue (0065 → 0076)

| Migration | Effet | Portée |
|---|---|---|
| `0065_name_en_libelles_anglais.sql` | `name_en` des libellés anglais | UPDATE produits |
| `0066_name_en_libelles_anglais_2.sql` | suite du même lot | UPDATE produits |
| `0067_fusion_doublons_nsn.sql` | **revue seule** (0 instruction) : constat des NSN partagés | lecture |
| `0068_photos_kkairis_manquantes.sql` | 9 photos `kkairis-nsn-*` posées | 9 UPDATE produits |
| `0069_catalogue_labels.sql` | crée la table `catalogue_labels` + index | CREATE TABLE |
| `0070_refusion_doublons_nsn.sql` | **revue seule** (0 instruction) | lecture |
| `0071_name_en_partie_latine.sql` | 42 préfixes latins (grec/latin mêlés) | UPDATE produits |
| `0072_name_en_libelles_grecs_allemands.sql` | 46 libellés grecs/allemands | UPDATE produits |
| `0073_renommer_fiches_sans_nom.sql` | 210 noms réduits à une référence | UPDATE produits |
| `0074_renommer_fiches_sans_nom_2.sql` | 20 noms, même lot | UPDATE produits |
| `0075_catalogue_eleven_references.sql` | ajoute 11 références absentes | INSERT produits |
| `0076_reviewed_product_labels.sql` | remplace une paire `name_fr`/`name_tr` exacte | UPDATE produits |

## 3. Photos et références vérifiées (0077 → 0079)

| Migration | Effet |
|---|---|
| `0077_uk_verified_130.sql` | `name_uk` de 130 fiches vérifiées |
| `0078_restore_verified_valve_photo.sql` | restaure une photo de vanne vérifiée |
| `0079_reviewed_reference_names.sql` | noms de références revus (2 UPDATE) |

## 4. Module prospection (0080 → 0081)

| Migration | Effet |
|---|---|
| `0080_prospection_module.sql` | crée les tables du module prospection (5 instructions) |
| `0081_prospection_schedule_qualification.sql` | `ALTER TABLE prospect_contacts` + 3 instructions |

## 5. Photos web vérifiées (0082 → 0084)

| Migration | Effet |
|---|---|
| `0082_reviewed_nsn_crosswalk.sql` | table de correspondance NSN revue |
| `0083_photos_web_verifiees.sql` | **119 photos** `verifie-nsn-*` (condition : `image_key` vide) |
| `0084_photos_web_corrections.sql` | 5 corrections sur ce lot |

## 6. Catalogue M109 (0085)

| Migration | Effet |
|---|---|
| `0085_catalogue_m109_valves.sql` | ajoute les deux composants NSN du M109 |

## 7. Push client (0086 → 0089)

| Migration | Effet |
|---|---|
| `0086_client_push.sql` | tables du push client |
| `0087_client_push_receipts.sql` | suivi de réception |
| `0088_push_campaigns.sql` | campagnes programmées |
| `0089_push_product.sql` | lien produit ↔ annonce |

## 8. Dernier lot de photos (0090 → 0093)

| Migration | Effet |
|---|---|
| `0090_photos_catalogue_verifiees.sql` | 55 photos vérifiées |
| `0091_repair_missing_product_image_files.sql` | 136 `image_key` cassés : 1 remplacé, 135 remis à NULL (le visuel de repli s'affiche) |
| `0092_photos_wbparts_nsn.sql` | 10 photos WBParts |
| `0093_retirer_kkairis_non_verifiees.sql` | retire 39 photos Kkairis non vérifiées à l'œil (repose à NULL, fichiers conservés) |

## Ordre d'exécution

L'ordre est celui du journal (`drizzle/migrations/meta/_journal.json`) :
0064 → 0097, sans exception. `npm run db:migrate`
(`scripts/migrate-catalogue-safely.mjs`) applique les migrations manquantes
dans cet ordre et refuse une migration dont le journal n'est pas à jour.

## Après les migrations

1. `VDS_MAIL_ENABLED=false` en production (voir `docs/communication-vds.md`).
2. `SEMEL_APP_GID=986` (voir `docs/communication-vds.md`).
3. Contrôles : 0 doublon NSN, 0 libellé contenant un NSN, 0 `name_fr` vide,
   0 `image_key` pointant vers un fichier absent.
4. Compteur photos : `select count(*) from products where active and image_key is null`
   (1 560 au 24 décembre, avant les 15 plateformes du lexique).

## 9. Noms français et plateformes (0096 → 0097)

Ces deux lots avaient été appliqués directement en base locale. Ils ont
désormais leurs migrations, conditionnelles comme les autres.

| Migration | Effet |
|---|---|
| `0096_noms_francais_majuscules.sql` | **114 noms français** tout en majuscules remplacés par leur libellé français traduit (condition : code exact **et** ancienne valeur exacte) |
| `0097_normalisation_plateformes.sql` | **1 039 fiches** reclassées : 13 variantes de plateforme → 7 valeurs retenues (condition : valeur exacte de `platform`) |

Aucune fiche supprimée, `name_tr` jamais modifié, aucun autre champ touché.

## À ne pas oublier

- Les **15 plateformes ajoutées au lexique** (`drizzle/data/lexique-catalogue.ts`,
  commit `1b73536`) ne sont **pas** une migration : il faut relancer
  `npx tsx scripts/seed-catalogue-terminologie.ts` après déploiement pour les
  écrire dans `product_platforms`.
- Les migrations `0094` et `0095` (`photos_nsnlookup_pn_exact`) sont arrivées
  après cette fiche : elles complètent des NSN et des photos sur des fiches
  actives dont le NSN et l'image sont vides.
