# Journal d’implémentation

## 21 décembre 2026 · contrôles et applications

- **Stock et Client**. #62 complète les recherches et la pagination dans `server/db.ts`, `server/routers.ts` et `mobile/lib/main.dart`. #67 sépare les téléchargements par espace dans `AndroidDownloads.tsx`.
- **Signature Android**. #68 et #70 adaptent la lecture des certificats Android. #71 contrôle la paire d’APK et les versions avec `scripts/android_manifests.py`, le workflow CI et `scripts/rollout.sh`. Les applications restent protégées par connexion.
- **Notifications**. #65 ajoute l’import des paramètres Firebase par le superadministrateur. La vérification sur téléphone reste ouverte.
- **Coordonnées publiques**. `client/src/content/legal.ts`, `Legal.tsx`, `server/cms-router.ts`, `server/seo.ts`, `scripts/seed-cms.mjs` et `server/services/invoice-pdf.ts` utilisent l’adresse de contact en `.com.tr`. Seule l’ancienne boîte générique est redirigée à l’affichage. Les autres adresses, les comptes et les archives sont conservés. Aucune migration ni exécution de données initiales.
- [Résultats et réserves](RAPPORT_TESTS.md) pour le site, les applications et les coordonnées.

## 21 décembre 2026 · premier passage

- Reprise depuis `v2026.12.21-1` et vérification du déploiement GitHub 50724793649. L’API annonce la version et la révision de production. Les deux APK sont conservés.
- Comparaison des brouillons Mailbox #52 et #53 avec main. Les limites de pièces jointes et les options de rédaction y sont déjà reprises. Clôture sans réintroduire les versions plus anciennes.
- Fusion de #58 (nouvel essai pour le contrôle de session admin et exercice de restauration isolé) et #59 (annuaires agricoles civils et suivi local). CI post-fusion réussie pour les deux.
- Correction des [instructions de messagerie](docs/acces-messagerie.md) après ouverture des deux boîtes. Les modèles de messages et les boîtes ont des adresses distinctes.
- `client/index.html`, `CookieConsent.tsx`, `audienceMeasurement.ts`, `App.tsx` — un seul avis, nouveau choix explicite après ajout de Google Analytics, pas de balise statique.
- `ProductQuickView.tsx`, `ImageLightbox.tsx`, `NewOrder.tsx` — navigation dans la galerie, vidéos, zoom centré sur le pointeur, famille technique et plateforme localisées séparément. Le panier et la vérification de commande réutilisent la fiche.
- `ClientDashboard.tsx` — accès au téléchargement Client indépendant de l’historique d’achat. Les routes Stock restent protégées.
- `.gitattributes` — scripts de sauvegarde au format Linux après reproduction d’un échec sur une copie Windows.
- [Résultats de vérification](RAPPORT_TESTS.md) et [travail restant](PLAN_EXECUTION.md).

## 19 décembre 2026 — reprise après alignement Git

### Déjà fait avant cette branche

- Revue PM des branches distantes : PR #38 fusionnée ; branches restantes classées fusionnées/fermées/obsolètes.
- Synchronisation locale et `origin/main` au commit `d4401af6a2ca3fbcce30eb6c2ab72b1b63965b73` après fusion de la PR #41.
- WIP local antérieur sauvegardé dans `stash@{0}` sans inclure `.env`. Le dossier local `.tmp-verif/` est conservé hors des commits.
- La CI de la PR #41 (`50493208736`) est verte : build/tests, test du script de persistance et compilation des APK Stock et Client. Le job VDS est ignoré pour une PR ; aucun déploiement n’a encore été déclenché.

### PR #41 — produit et version release (fusionnée)

- `client/src/pages/admin/AdminProducts.tsx` : le code produit ouvre la fiche rapide avec photo/zoom.
- `client/src/pages/admin/AdminPrices.tsx` : la référence ouvre la même fiche depuis l’historique des prix.
- `client/src/pages/admin/AdminQuotes.tsx` : la référence de devis ouvre la fiche sans fermer la liste.
- `client/src/pages/client/ClientRequests.tsx` : la référence ouvre la fiche dans le portail client.
- `scripts/persist-production-release.py` et `.github/workflows/ci.yml` : une release inscrit atomiquement `SITE_URL`, `APP_VERSION` et `COMMIT_SHA` dans la configuration persistante du VDS, sans remplacer les autres réglages. Le contrôle CI vérifie la conservation des paramètres non ciblés et l’idempotence.
- Les données, prix et règles métier ne sont pas modifiés. Pas de migration.
- Vérifications locales antérieures : TypeScript, 377 tests, builds web/serveur, 22 tests Flutter et i18n 6 langues / 1 032 clés. Le contrôle Python du script de persistance a réussi dans la CI `50493208736` : valeurs préservées, écriture atomique et relance idempotente.
- `README.md` renvoie vers `docs/acces-messagerie.md`, qui décrit les boîtes `.com.tr`, l’accès IMAP/TLS et précise que `/admin/emails` affiche des modèles, pas une boîte de réception.
