# Migrations 0052 et 0053 — ce qu'elles font et ce qu'il faut vérifier avant la production

Fiche de revue, 16 décembre 2026. Les deux migrations sont **purement additives** : elles créent des tables et insèrent des lignes dans ces tables neuves. Aucune instruction `ALTER`, `DROP`, `UPDATE` ou `DELETE` ne touche une table existante (`products`, `orders`, `users`…).

## 1. `0052_blog.sql` — blog d'entreprise

**Crée**

| Table | Rôle |
|---|---|
| `blog_categories` | rubriques, nom dans les six langues, ordre d'affichage |
| `blog_posts` | articles : une colonne par langue (titre, résumé, corps), statut, date de publication, catégorie (FK `ON DELETE SET NULL`) |

Index : `blog_categories_slug_uq`, `blog_categories_order_idx`, `blog_posts_slug_uq`, `blog_posts_status_idx`, `blog_posts_category_idx`.

**Insère** (garde `WHERE NOT EXISTS`, donc une seule fois)

- 5 rubriques : catalogue, production, qualité, approvisionnement, réglementation ;
- 3 articles publiés, dans les six langues, avec un décalage de date (`now() - n jours`).

**Servi par** : routeur tRPC `blog` (`server/blog-router.ts`), rendu serveur des articles publiés dans `server/seo.ts`, pages client `/blog` et `/blog/:slug`, administration `/admin/blog`.

## 2. `0053_catalogue_terminologie.sql` — terminologie du catalogue

**Crée**

| Table | Rôle |
|---|---|
| `product_term_types` | familles de pièces (mécanique, hydraulique…) en six langues |
| `product_term_translations` | libellé source du catalogue → traduction fr / ar / ru / en / tr / uk |
| `product_platforms` | plateformes (M113, Léopard, série M…) en six langues |

Index : `product_term_types_code_uq`, `product_term_translations_source_uq`, `product_term_translations_type_idx`, et l'unicité sur `product_platforms.source`.

**Insère** : familles et plateformes, avec `ON CONFLICT DO NOTHING` (rejouable sans erreur).

**Servi par** : `server/catalogue-terminologie.ts` (chargé en cache à la première lecture) ; `server/produit-localise.ts` pour le rendu localisé d'une fiche. **Rien n'est branché sur les routes publiques pour l'instant** : les deux modules ne sont appelés que par les scripts `seed-catalogue-terminologie.ts` et `localiser-catalogue.ts`. Aucune page ne dépend donc de ces tables au démarrage.

## 3. Ce qui peut casser, et ce que ça coûte

| Risque | Gravité | Parade |
|---|---|---|
| Ordre du journal : `0052_blog` doit rester avant `0053_catalogue_terminologie` (idx 54 puis 55) | Moyenne | Contrôlé par `scripts/check-migrations.mjs` (CI verte) ; ne jamais réordonner |
| Migration lente si les tables sont grosses | Faible | Tables neuves : les `CREATE TABLE` sont instantanés |
| Contenu de démonstration dans le blog | Faible | 3 articles publiés apparaissent sur `/blog` dès le déploiement ; modifiables ou supprimables depuis Admin → Blog |
| Rejeu de la migration | Faible | 0052 : `WHERE NOT EXISTS` ; 0053 : `ON CONFLICT DO NOTHING` ; les deux sont sans effet au second passage |
| Rollback | Faible | `DROP TABLE blog_posts, blog_categories` et `DROP TABLE product_term_translations, product_platforms, product_term_types` — aucune donnée existante n'est concernée |

## 4. Vérification sur une base de recette

Le service de migration tourne à part (`docker-compose.production.yml`, profil `tools`, commande `pnpm run db:migrate`), avec une sauvegarde PostgreSQL faite par le workflow avant bascule. Sur une copie de la base :

```bash
# 1. Sauvegarde d'abord
pg_dump "$DATABASE_URL" -Fc -f recette-avant-0052-0053.dump

# 2. Appliquer
pnpm run db:migrate

# 3. Contrôler
psql "$DATABASE_URL" -c "\d blog_posts" -c "\d product_term_translations"
psql "$DATABASE_URL" -c "SELECT count(*) FROM blog_categories;"   -- attendu : 5
psql "$DATABASE_URL" -c "SELECT count(*) FROM blog_posts;"        -- attendu : 3
psql "$DATABASE_URL" -c "SELECT status, count(*) FROM blog_posts GROUP BY status;"
psql "$DATABASE_URL" -c "SELECT count(*) FROM product_platforms;" -- attendu : nombre de plateformes du lexique
psql "$DATABASE_URL" -c "SELECT * FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 3;"
```

Puis, dans l'application :

1. `/blog` répond 200 et liste les 3 articles ; `/blog/<slug>` répond 200.
2. Un article passé en brouillon depuis Admin → Blog renvoie 404 (vérifié par les tests `server/routers.test.ts`).
3. `/urunler` et une fiche produit répondent normalement (aucune dépendance aux tables de terminologie).
4. `/api/health` renvoie `db.status: "ok"`.

## 5. Conclusion

Les deux migrations sont sans risque pour les données existantes et sans dépendance de démarrage. Le seul effet visible en production sera l'apparition de la page blog avec trois articles de départ. Le déploiement reste à déclencher explicitement par une release GitHub `[deploy-production]`.
