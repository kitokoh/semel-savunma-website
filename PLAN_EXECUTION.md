# Plan d’exécution SEMEL Savunma

## Priorités et critères de sortie

### P0 — Alignement et sûreté des données

- `main` local et `origin/main` sont alignés sur `43fd8b2` après revue/fusion des branches.
- La CI protège les migrations ; aucun reset ni écrasement par seeder en production.
- Avant release : dump validé, migration examinée, chemin de retour défini et health check effectué.
- **À prouver :** restauration d’une sauvegarde hors production et réussite réelle d’un déploiement tagué. Le run CI observé a ignoré le job deploy.
- Corriger l’écart live `.com.tr` : admin `v2026.12.19-2` / `ef116a17e90e`, API health `dev/local`, release `v2026.12.19-3` disponible. Le workflow a maintenant un script de persistance à valider en CI puis à appliquer lors d’une release.

### P1 — Parcours produit, client et stock

- Fiche produit/zoom accessibles depuis chaque liste de commandes, devis et tarifs web ; changements de cette branche : quatre listes.
- Reproduire le chargement des stocks sur téléphone avec dernière APK, rôle stock, API `.com.tr` et données réelles de test.
- Valider création de produit, photo/vidéo, galerie/caméra, emplacement, quantité entrante/sortante, code barre et mouvement historisé.
- Ficher les versions des deux APK et l’accès de téléchargement selon le rôle.

### P2 — Livraison des notifications

- Configurer et tester réception d’e-mail VDS ; examiner SPF/DKIM/DMARC et retour d’erreur.
- Enregistrer les appareils FCM puis envoyer une notification de test à chaque flavor ; confirmer réception foreground/background.
- Compléter WhatsApp Cloud API, modèles approuvés, consentement et retour d’état.
- Le relais e-mail VDS est marqué connecté et le fondateur rapporte des envois réussis. Si un message précis manque, examiner son événement dans l’admin ; Resend marketing est un canal séparé.
- Une valeur « connecté » ne remplace pas la preuve sur destinataire test.

### P3 — Administration et releases

- Améliorer la densité, cohérence, erreurs et navigation des pages admin selon `ADMIN_UX_REDESIGN.md`.
- Conserver la version déployée/commit/dernière release dans le dashboard.
- Si l’on ajoute un bouton de mise à jour admin : authentification super-admin, release GitHub publiée/validée, maintenance, sauvegarde, migrations additives, APK si modifiés, health check et rollback. Ne pas accepter un SHA arbitraire.
- Ne pas confondre merge `main`, création de release, compilation APK, publication d’APK et mise en production.

### P4 — Prospection, conformité et visibilité

- Intégrer `services/semel_ai` seulement après préproduction et revue permissions/consentement.
- Décider e-Fatura vs export comptable et paiement carte vs virement.
- Vérifier Google Business/Search Console dans le compte autorisé ; confirmer avant publication et mesurer après.
- Essayer le déclenchement d’avis sans bloquer ni harceler l’utilisateur ; vérifier consentement cookies en réseau.

## État de ce passage

- Branche de travail : `codex/product-details-all-lists`, créée depuis `main` aligné.
- Ajout en cours des ouvertures de fiche produit dans quatre listes (voir `CHANGELOG_IMPLEMENTATION.md`).
- TypeScript et 377 tests passent ; build frontend et serveur validés. Le build frontend conserve un avertissement existant sur le bundle principal >500 Ko.
- Flutter : 22 tests réussis ; i18n : 6 langues / 1 032 clés. Le catalogue distant est à 0/3 564 pour UK.
- `.com.tr` vérifié dans Chrome : vitrine/admin accessibles, base `ok`, 62/62 migrations. L’API et l’admin ne concordent pas sur la version. E-mail VDS connecté ; FCM et WhatsApp à configurer.
- Aucun déploiement, changement de base, DNS ou secret de production n’a été effectué.

## Ordre restant

1. Valider le script de version persistante en CI, intégrer la branche, puis livrer une release `.com.tr` et vérifier `/api/health`.
2. Tester les quatre ouvertures produit en local et en production après livraison.
3. Reproduire le chargement des stocks sur le téléphone avec un compte magasin ; valider photo, emplacement, détails et mouvements.
4. Configurer FCM/WhatsApp et confirmer une notification reçue sur chaque canal.
5. Restaurer une sauvegarde dans un environnement isolé, puis fermer les décisions finance/conformité de l’audit.
