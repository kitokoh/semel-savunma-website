# Release `v2027.01.01-1` — parcours commercial par ligne, portail client, messagerie

Préparée le **1er janvier 2027**. Ce document décrit ce que contient la release,
ce qu'elle ne contient pas, comment la créer et comment la vérifier après
déploiement.

---

## 1. Pourquoi cette release

La production (`semelsavunma.com`) sert `v2026.12.30-1` (`dec76cbe`, 139 migrations).
Depuis, `main` a avancé de **260 commits** (267 fichiers, +27 136 / −1 291) :
parcours devis → offre versionnée → commande avec décision par ligne, portail
client web, messagerie/transfert, campagne de vœux, changement d'adresse
e-mail, sessions révocables, stock hors ligne mobile, colisage, tarifs.

## 2. Contenu exact

| Domaine | Ce qu'il apporte |
| --- | --- |
| Devis / offres (#158, #159, #160) | décision client **par ligne** (accepter / refuser avec motif), offre versionnée, commande unique excluant les lignes refusées, atelier admin (chemin stock / fabrication / approvisionnement, quantité promise, date cible, prévisualisation) |
| Portail client (DY) | dossier client web, révision active = dernière révision non brouillon, refus des décisions sur une révision obsolète |
| Messagerie / transfert (DK, DN, DO, DP, DQ, DR, DS) | ouverture des fournisseurs webmail sans perdre les brouillons, navigation du bandeau, restauration Maildir et pièces jointes |
| Campagne de vœux (EG) | brouillon privé par administrateur, retour agrégé, test de capture réservé au super-administrateur |
| Compte (EF, DX) | changement de sa propre adresse e-mail (jeton haché, usage unique, 30 min, sessions révoquées), sessions OAuth révocables, journal d'activité borné |
| Catalogue / tarifs (EC, EJ, #186) | libellés ukrainiens, éditeur de tarif partagé, sélection de tarif unique, périodes de prix sérialisées |
| Colisage / proforma (EA, EB) | proforma automatique, colisage international deux colis, cachet du signataire, cotes LTR en arabe |
| Mobile (DW, ED, #74, #75, #78, #79) | stock hors ligne, reprise après coupure, mise à jour APK, lien de notification validé par serveur |
| Exploitation (#77, #80, #194) | sauvegardes chiffrées vérifiables, ordre de release lié à un tag vérifié, contrôles Windows |

## 3. Migrations — 4 nouvelles, toutes additives

| Migration | Effet |
| --- | --- |
| `0137_activity_and_private_crm.sql` | tables `public_activity_grants` et CRM privé |
| `0138_distributor_zone_normalized.sql` | normalisation de la zone distributeur, avec garde sur les engagements en conflit |
| `0139_revocable_auth_sessions.sql` | table `auth_sessions` (registre de sessions révocables) |
| `0140_email_change_requests.sql` | table `email_change_requests` (jeton haché, usage unique, expiration) |

Aucune suppression de table ni de colonne, aucune donnée modifiée. La
production est à `applied: 139, expected: 139` ; après déploiement elle doit
répondre `applied: 143, expected: 143`.

## 4. Ce que la release ne contient pas

- Aucune recompilation Android n'est nécessaire : `web_only: true` suffit.
- Aucun changement de domaine ni de configuration Caddy.

## 5. Vérifications faites avant le tag

- `vitest run` complet : **240 fichiers passés, 9 ignorés ; 2 364 tests passés, 30 ignorés**.
- `tsc --noEmit` sur le périmètre modifié : 0 erreur (le typecheck complet dépasse
  la mémoire du sandbox de préparation).
- `node scripts/check-migrations.mjs` : journal cohérent, **143 migrations**.
- CI GitHub `build-and-test` : **succès** sur le commit `5a9165d0`.

## 6. Créer la release et déployer

```sh
git push origin v2027.01.01-1
gh release create v2027.01.01-1 --title "v2027.01.01-1 — parcours commercial par ligne" \
  --notes-file docs/release-v2027.01.01-1.md
# Actions → CI → Run workflow
#   branche/tag : v2027.01.01-1
#   deploy_production : true
#   confirm_tag : v2027.01.01-1
#   web_only : true
```

Le workflow vérifie : tag exact, `run_attempt == 1`, ancêtre de `origin/main`,
release publiée non-draft/non-prerelease, puis sauvegarde PostgreSQL, migrations,
contrôle `/api/health` et bascule Caddy (rollback automatique via `scripts/rollout.sh`).

## 7. Après déploiement — vérification

```sh
curl -s https://semelsavunma.com/api/health
# attendu : ok:true, version.app = v2027.01.01-1, db.status = ok,
#           applied = 143, expected = 143
```

Puis contrôle rapide : `/fr`, `/tr`, `/fr/urunler`, `/fr/giris`, `/fr/admin` → 200 ;
`/` → 301 vers `/tr`.

## 8. Retour arrière

Redéployer le tag précédent `v2026.12.30-1` via le même workflow. Les 4
migrations étant additives, un retour arrière du code seul est sans perte de
données ; les tables ajoutées peuvent rester en place (ignorées par l'ancienne
version). Suppression optionnelle, dans l'ordre inverse, uniquement si
nécessaire :

```sql
DROP TABLE IF EXISTS email_change_requests;
DROP TABLE IF EXISTS auth_sessions;
DROP TABLE IF EXISTS public_activity_grants;
```
