# ADR-0001 : CMS maison, contenu en base, dictionnaire compilé en repli

## Statut
Accepté

## Contexte

Le site était un site vitrine dont **tous** les textes vivaient dans un
dictionnaire TypeScript (`client/src/i18n/dictionary.ts`), en trois langues
(FR/TR/AR). Changer une phrase, un titre ou une image exigeait une modification
de code, une revue et un redéploiement. Le besoin exprimé est celui d'un
WordPress : une personne non développeuse doit pouvoir modifier le contenu
depuis un espace d'administration, et le site doit être disponible en six
langues (FR, EN, AR, TR, RU, UK).

Contraintes :

- L'application tourne dans un conteneur sans volume persistant : le disque est
  effacé à chaque déploiement.
- Le site public ne doit jamais s'afficher vide, même si la base est
  indisponible ou si une clé n'a pas encore été traduite.
- Le contenu existant (≈530 clés × 3 langues) doit être repris sans régression.
- L'équipe est petite : la solution doit rester compréhensible et réversible.

## Décision

1. **Le contenu éditorial vit en base** (`content_entries` : `key`, `locale`,
   `value`, plus `section`/`page_slug`/`label` pour l'éditeur). Une ligne par
   clé et par langue.
2. **Le dictionnaire compilé reste la valeur par défaut.** `I18nProvider`
   résout une clé dans cet ordre : base pour la langue courante → base en
   français → dictionnaire compilé. Une base vide affiche donc le site complet,
   et une clé ajoutée au code fonctionne avant même d'être traduite.
3. **Le dictionnaire français définit le type** (`TranslationKey`). Les cinq
   autres dictionnaires sont typés `Record<TranslationKey, string>` : une
   traduction manquante est une erreur de compilation, pas un trou dans la page.
4. **Les images sont stockées en base** (`media_blobs`, base64) et servies par
   `GET /media/:id` avec ETag et cache d'un an.
5. **Chaque écriture est journalisée** dans `content_revisions` (avant/après,
   auteur, date), dans le même appel que la modification.
6. **Le contenu initial est une migration de données** (`0004_cms_seed.sql`),
   idempotente (`ON CONFLICT DO NOTHING`), donc présente en production dès le
   premier déploiement et sans risque de réécrire un texte déjà retouché.

## Conséquences

**Ce qui devient plus facile**

- Modifier un texte, une image, un titre de page ou une méta-description ne
  demande plus ni code ni redéploiement.
- Ajouter une langue ne touche qu'un seul point : `LOCALES` et un dictionnaire.
- L'historique permet de revenir sur une modification malheureuse.
- Le site reste affichable si la base tombe : le repli compilé prend le relais.

**Ce qui devient plus difficile / ce qu'on accepte**

- **Deux sources de vérité.** Le dictionnaire et la base peuvent diverger. C'est
  assumé : la base gagne, le dictionnaire sert de filet. `pnpm db:seed` réaligne
  les clés manquantes sans écraser les valeurs éditées.
- **Les images en base alourdissent les sauvegardes** et ne passent pas par un
  CDN. Acceptable à l'échelle d'un site vitrine (8 Mo max par image) ; à
  remplacer par un stockage objet si le volume devient important.
- **Pas d'éditeur visuel en place** (pas de « cliquer sur le texte pour
  l'éditer »). L'édition se fait par formulaire, page par page. Un mode
  prévisualisation en direct serait la prochaine étape naturelle.
- **Pas de workflow de publication** (brouillon → relecture → publié) au niveau
  du texte : une modification est immédiatement en ligne. Les pages, elles, ont
  un indicateur publié/brouillon.

## Alternatives écartées

| Option | Pourquoi non |
|---|---|
| **WordPress headless** (WP + API REST) | Ajoute un second runtime, une seconde base et une seconde surface de sécurité à maintenir, pour un site de cinq pages. Le CMS maison réutilise l'auth, la base et le déploiement existants. |
| **CMS SaaS** (Contentful, Sanity, Strapi Cloud) | Coût récurrent, dépendance externe, et il faudrait de toute façon migrer les 530 clés et brancher les six langues. |
| **Fichiers JSON dans le dépôt, édités via l'admin + commit Git** | Chaque modification de texte déclencherait un build et un déploiement, et deux éditeurs simultanés se marcheraient dessus. |
| **Images sur le disque du conteneur** | Le disque est éphémère : les images disparaîtraient au redéploiement suivant. |
| **Tout en base, sans dictionnaire de repli** | Une base vide ou une API lente afficherait un site blanc — inacceptable pour un site vitrine. |
