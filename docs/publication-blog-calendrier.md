# Publier les douze articles du blog — calendrier à valider

Préparé le **17 décembre 2026**. Ce document est la décision à prendre avant de
lancer quoi que ce soit en production : **les dates proposées ne sont pas
éditoriales, elles sont à vous de fixer**.

---

## 1. Le problème, en une phrase

Les douze articles écrits dans le dépôt (`scripts/blog-seed/`) n'ont jamais été
publiés en production. Les cinq scripts qui les insèrent posaient
`publishedAt: new Date()` : un article prenait **la date du jour où le script
tournait**. Les relancer en production aurait daté les douze articles
« maintenant », devant trois articles réellement en ligne depuis fin
novembre / début décembre.

## 2. Ce qui a changé dans le dépôt

| Fichier | Rôle |
| --- | --- |
| `scripts/blog-seed/types.ts` | types partagés (six langues, article, traductions) |
| `scripts/blog-seed/catalogue.ts` | 3 articles (rubrique `catalogue`) |
| `scripts/blog-seed/equilibrage.ts` | 3 articles (`uretim` ×2, `tedarik` ×1) |
| `scripts/blog-seed/kalite.ts` | 3 articles (`kalite`) |
| `scripts/blog-seed/mevzuat.ts` | 3 articles (`mevzuat`) |
| `scripts/blog-seed/launch.ts` | l'article de lancement (`blog-lansmani-neden-yaziyoruz`) |
| `scripts/blog-seed/calendrier.ts` | **les dates**, et la règle de publication |
| `scripts/seed-blog-depot.ts` | le seed idempotent qui lit les deux |
| `server/blog-seed.test.ts` | 11 tests : calendrier complet, six langues, ordre des dates |

Les cinq anciens scripts ne sont plus dans le dépôt ; leur contenu est repris
sans modification dans `scripts/blog-seed/` (vérifié par les tests : 13 articles,
6 langues chacun).

Le contenu des articles n'a **pas** été réécrit : il a été déplacé tel quel dans
`scripts/blog-seed/`. Les cinq anciens scripts (`seed-blog-catalogue.ts`,
`seed-blog-equilibrage.ts`, `seed-blog-kalite.ts`, `seed-blog-launch.ts`,
`seed-blog-mevzuat.ts`) ont été **supprimés du dépôt** : leur contenu vit
désormais dans `scripts/blog-seed/`, et leur logique de date est remplacée par
`scripts/blog-seed/calendrier.ts`. Il ne reste qu'un point d'entrée,
`scripts/seed-blog-depot.ts`.

## 3. La règle du seed

1. **Déjà publié → jamais touché.** Ni le texte, ni la date. Un article
   retouché depuis Admin → Blog garde ses retouches.
2. **Date arrivée, absent → créé et publié** à cette date.
3. **Date arrivée, présent en brouillon sans date → publié** à cette date.
4. **Date à venir → brouillon sans date.** Le passage du jour J publie.
5. **Rien n'est supprimé.** Aucun `DELETE`, aucun `UPDATE` de contenu.

Conséquence : le script peut tourner tous les jours sans risque. C'est ce qui
permet de le mettre en tâche quotidienne une fois les dates validées.

## 4. Les dates proposées

Heure fixe : **09:00 UTC** (12:00 à Istanbul), pour que la journée affichée soit
la même partout. Un article par jour, dans l'ordre où il a du sens de les lire.

| Date | Article | Rubrique |
| --- | --- | --- |
| 2026-12-18 | `blog-lansmani-neden-yaziyoruz` | catalogue |
| 2026-12-19 | `nsn-nasil-okunur` | catalogue |
| 2026-12-20 | `teklif-istegi-nasil-hazirlanir` | catalogue |
| 2026-12-23 | `yanlis-referansin-maliyeti` | catalogue |
| 2026-12-27 | `olcu-raporu-nasil-okunur` | kalite |
| 2026-12-30 | `malzeme-sertifikasi-ve-izlenebilirlik` | kalite |
| 2027-01-03 | `tedarik-zincirinde-izlenebilirlik` | kalite |
| 2027-01-07 | `muadil-parca-ne-zaman-uygun` | mevzuat |
| 2027-01-10 | `ithalatta-gumruk-ve-belge-kontrolu` | mevzuat |
| 2027-01-14 | `yedek-parca-uygunluk-belgesi` | mevzuat |
| 2027-01-17 | `tersine-muhendislik-ne-zaman-gerekli` | uretim |
| 2027-01-21 | `prototipten-seriya-uretime` | uretim |
| 2027-01-24 | `kritik-parca-stogu-nasil-kurulur` | tedarik |

Trois articles sont **déjà en ligne** et ne figurent pas dans ce tableau : ceux
de la migration `0052_blog.sql` (`tedarik-zinciri-ve-teslim` 29/11,
`yerlilestirme-neden-baslar` 06/12, `nsn-nedir-nasil-okunur` 12/12).

Les dates sont resserrées en décembre (5 articles) puis espacées à un rythme
d'environ un tous les trois jours en janvier : c'est une proposition de rythme,
pas une contrainte. **Un article par jour, une date par article** : le test
`ne date aucun article le même jour` le vérifie.

## 5. Ce qu'il faut décider

- [ ] Les dates conviennent-elles ? Sinon, lesquelles changer ?
- [ ] Le rythme (5 en décembre, 8 en janvier) est-il celui voulu ?
- [ ] `nsn-nasil-okunur` existe déjà en **brouillon** en développement (jamais
      publié). On le publie à sa date, ou on le laisse en brouillon ?

Tant que ces points ne sont pas tranchés, rien n'est poussé en production.

## 6. Comment lancer, quand les dates sont validées

```sh
# 1. Simulation : dit exactement ce qui serait créé, publié ou laissé tel quel
npx tsx scripts/seed-blog-depot.ts

# 2. Écriture réelle, sur la base pointée par DATABASE_URL
npx tsx scripts/seed-blog-depot.ts --apply
```

Sur la base de développement, la simulation puis l'écriture donnent :

```
13 articles dans le dépôt · 5 rubriques · mode simulation (ajoutez --apply)

en attente (1)
  2026-12-19  nsn-nasil-okunur

inchangé (12)
  … les douze articles déjà présents

Simulation : rien n'a été écrit.
```

Puis, après `--apply` : `Terminé : 0 créé(s), 0 publié(s), 12 inchangé(s).` et
une deuxième exécution donne **le même résultat** — c'est la vérification
d'idempotence.

## 7. Après publication, en production

1. `GET /trpc/blog.list?input={"locale":"tr"}` → **15 articles**.
2. `./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564` : le blog doit
   passer de 18 à **90 URL** (15 × 6) une fois le découpage déployé.
3. Remplir la première ligne du tableau de suivi de
   `docs/verification-search-console-sitemap.md`.
