# Checklist de mise en production — catalogue Semel Savunma

Établie le 24 décembre 2026, à partir de `docs/architecture/deployment.md`,
`docs/architecture/communications-production.md`, `docs/communication-vds.md`
et `docs/migrations-a-rejouer-production-0064-0097.md`.

Cocher dans l'ordre. Chaque étape indique **la commande** et **le contrôle**
qui prouve qu'elle est passée. Rien n'est supprimé, rien n'est écrasé.

---

## 0. Avant de toucher à la production

- [ ] **Sauvegarde `pg_dump`** de la base de production, horodatée, conservée
      hors du VDS. C'est le seul retour arrière possible pour les migrations
      qui touchent `products` (0065 → 0093).
- [ ] Relever l'état de départ dans `/api/health` :
      `curl -s https://semelsavunma.com.tr/api/health`
      → noter `version.commit`, `db.status`, `db.applied`, `db.expected`.
- [ ] Noter les compteurs de départ (à comparer à l'arrivée) :

```sql
select count(*) filter (where active)                as actifs,
       count(*) filter (where not active)            as inactifs,
       count(*) filter (where active and image_key is null) as sans_image,
       count(*) filter (where nsn is not null)       as avec_nsn
from products;
```

- [ ] Vérifier qu'aucune migration du dépôt n'est plus récente que la version
      déployée : `ls drizzle/migrations/*.sql | wc -l` = 100 fichiers.

---

## 1. Migrations 0064 → 0093

- [ ] Appliquer dans l'ordre du journal, sans exception :
      `npm run db:migrate` (`scripts/migrate-catalogue-safely.mjs`).
      Le script refuse une migration dont le journal n'est pas à jour.
- [ ] Contrôle : `db.status = "ok"` et `db.applied = db.expected` dans
      `/api/health` (100 sur 100).
- [ ] Contrôle : les 4 tables du schéma minimum existent (`products`,
      `site_pages`, `catalogue_labels`, `prospect_contacts`).
- [ ] Contrôle : 0 doublon NSN

```sql
select nsn, count(*) from products where active and nsn is not null
group by nsn having count(*) > 1;
```

- [ ] Contrôle : 0 libellé contenant un NSN

```sql
select count(*) from products
where active and (name_fr ~ '^[0-9]{4}-?[0-9]{2}-?[0-9]{3}-?[0-9]{4}$'
               or name_fr ~ '[0-9]{4}-[0-9]{2}-[0-9]{3}-[0-9]{4}');
```

- [ ] Contrôle : 0 `name_fr` vide

```sql
select count(*) from products where active and coalesce(btrim(name_fr),'') = '';
```

- [ ] Contrôle : aucun `image_key` ne pointe vers un fichier absent

```sql
select count(*) from products
where active and image_key is not null
  and image_key like '/images/products/%';
-- puis comparer la liste des fichiers à client/public/images/products/
```

- [ ] Contrôle : les compteurs d'arrivée sont cohérents avec ceux du départ
      (mêmes actifs/inactifs ; `sans_image` a **baissé**, jamais monté).

---

## 2. Réglages du serveur (`/opt/semel/.env`)

- [ ] `SEMEL_APP_GID=986` — GID du groupe hôte `semel-mail`.
      Vérifier sur l'hôte : `getent group semel-mail` (doit répondre 986).
- [ ] `VDS_MAIL_ENABLED=false` — **les envois transactionnels restent coupés**
      tant que la recette de remise réelle n'est pas validée.
- [ ] Vérifier que les autres variables attendues sont présentes sans les
      afficher : `AUTH_PROVIDER=local`, `MARKETING_SEGMENT_ID`,
      `RESEND_API_KEY`, `QUOTE_NOTIFY_EMAIL`.
      Comparer à `.env.production.example`.
- [ ] Recréer le service `app` avec la version et le commit actifs :
      `sudo bash scripts/rollout.sh <sha 40 caractères>`
- [ ] Contrôle : le processus applicatif est bien membre du groupe 986
      → `docker exec semel-app-1 id`
- [ ] Contrôle : le socket mail est visible dans le conteneur
      → `/run/semel-mail/smtp.sock` (montage en lecture seule)
- [ ] Contrôle : `/api/health` renvoie `db.status = "ok"`, la version attendue,
      et les deux routes APK en 401 sans session.

> Ne jamais copier de secret dans Git ni dans un document. Ne pas vider la
> file Postfix. Le point `/api/health` vérifie la version et la base, **pas**
> le transport SMTP : la remise se contrôle séparément.

---

## 3. Après déploiement — lexique des plateformes

- [ ] Les 15 plateformes ajoutées au lexique (commit `1b73536`) ne sont pas
      une migration : relancer le seed
      → `npx tsx scripts/seed-catalogue-terminologie.ts`
- [ ] Contrôle : `select count(*) from product_platforms;` → le total inclut
      les 15 nouvelles entrées.
- [ ] Contrôle : `select source from product_platforms where name_fr is null;`
      → 0 ligne.

---

## 4. Lots faits en local sans fichier de migration

Ces corrections ont été appliquées directement en base locale. Si la base de
production diffère, il faut les rejouer par migration :

- [x] **114 noms français en majuscules** corrigés → migration `0096_noms_francais_majuscules.sql`
- [x] **1 039 plateformes normalisées** → migration `0097_normalisation_plateformes.sql`
- [ ] **98 groupes de doublons NSN** fusionnés (100 fiches désactivées) — toujours
      sans fichier de migration

Contrôle : `select count(*) from products where active and name_fr = upper(name_fr) and name_fr ~ '[A-Z]';` → 0.

---

## 5. Images

- [ ] Vérifier que les fichiers photo sont bien dans l'image Docker livrée
      (`client/public/images/products/`), y compris les `bing-*.jpg` et les
      `verifie-nsn-*.jpg` référencés par les migrations 0083 → 0093.
- [ ] Contrôle : `image_key` vide → le visuel de repli s'affiche (pas de
      carré cassé) sur une fiche témoin.
- [ ] Compteur attendu au 24 décembre : **3 835 fiches avec photo**,
      **1 560 sans image** (dont 258 avec NSN, 1 359 avec P/N seul, 53 sans
      référence).

---

## 6. Retour arrière (si besoin)

- **Migrations** : restaurer le `pg_dump` pris en étape 0. Ne pas rejouer les
  migrations à l'envers ; elles sont conditionnelles et ne se défont pas
  proprement à la main.
- **Envois mail** : remettre `VDS_MAIL_ENABLED=false` et recréer `app` via
  `scripts/rollout.sh` avec la version et le commit actifs. Ne pas vider la
  file Postfix ; contrôler séparément les messages déjà acceptés.
- **Photos retirées par 0093** : les fichiers Kkairis sont conservés dans le
  dépôt ; réinjecter les valeurs de 0090 pour les 39 codes après contrôle
  visuel.

---

## Récapitulatif express

| Étape | Commande | Preuve |
|---|---|---|
| Sauvegarde | `pg_dump` | fichier horodaté hors VDS |
| Migrations | `npm run db:migrate` | `/api/health` : 100/100, `status=ok` |
| Réglages | éditer `/opt/semel/.env` | `SEMEL_APP_GID=986`, `VDS_MAIL_ENABLED=false` |
| Déploiement | `scripts/rollout.sh <sha>` | `docker exec semel-app-1 id` → groupe 986 |
| Lexique | `npx tsx scripts/seed-catalogue-terminologie.ts` | `product_platforms` compte +15 |
| Contrôles | requêtes SQL ci-dessus | 0 doublon, 0 NSN dans un nom, 0 `name_fr` vide |
