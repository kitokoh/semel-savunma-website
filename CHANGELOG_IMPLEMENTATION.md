# Journal d’implémentation

## 19 décembre 2026 — reprise après alignement Git

### Déjà fait avant cette branche

- Revue PM des branches distantes : PR #38 fusionnée ; branches restantes classées fusionnées/fermées/obsolètes.
- Synchronisation locale sur le même commit que `origin/main` : `43fd8b2c7bab3066b2fd2dbd1a8e96e37bf3e7b1`.
- WIP local antérieur sauvegardé dans `stash@{0}` sans inclure `.env`. Le dossier local `.tmp-verif/` est conservé et ignoré par Git.
- Workflow CI post-fusion `50486531736` vert ; job production ignoré. Aucun déploiement déclenché.

### Cette branche

- `client/src/pages/admin/AdminProducts.tsx` : le code produit ouvre la fiche rapide avec photo/zoom.
- `client/src/pages/admin/AdminPrices.tsx` : la référence ouvre la même fiche depuis l’historique des prix.
- `client/src/pages/admin/AdminQuotes.tsx` : la référence de devis ouvre la fiche sans fermer la liste.
- `client/src/pages/client/ClientRequests.tsx` : la référence ouvre la fiche dans le portail client.
- `scripts/persist-production-release.py` et `.github/workflows/ci.yml` : une release inscrit atomiquement `SITE_URL`, `APP_VERSION` et `COMMIT_SHA` dans la configuration persistante du VDS, sans remplacer les autres réglages. Le contrôle CI vérifie la conservation des paramètres non ciblés et l’idempotence.
- Les données, prix et règles métier ne sont pas modifiés. Pas de migration.
- Vérifications locales antérieures : TypeScript, 377 tests, builds web/serveur, 22 tests Flutter et i18n 6 langues / 1 032 clés. Le contrôle Python ajouté au workflow attend encore sa première exécution CI.

### Décisions et points encore ouverts

- Utiliser `.com.tr` jusqu’à l’achèvement du transfert `.com`.
- Récupérer une preuve de sauvegarde restaurable ; le job programmé seul ne suffit pas.
- Reproduire l’échec de chargement des stocks sur l’APK installée.
- Le relais e-mail VDS est connecté dans l’admin et les envois antérieurs sont confirmés par le fondateur. FCM et WhatsApp restent non configurés en production.
- Résoudre l’écart version admin (`v2026.12.19-2`) / API health (`dev/local`) et livrer la release `.19-3` après vérification CI.
- Finir vidéo catalogue et décider e-Fatura/paiement.

## Règle de mise à jour

Ajouter une entrée à chaque lot fusionné ou vérifié ; distinguer explicitement code écrit, tests réussis, déploiement, et validation utilisateur réel.
