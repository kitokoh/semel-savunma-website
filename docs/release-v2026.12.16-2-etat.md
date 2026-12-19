# Release `v2026.12.16-2` — demande et état réel

Demande du 16 décembre 2026 : préparer une release `[deploy-production]` avec le tag `v2026.12.16-2`.
**Rien n'a été créé** : le tag et la release demandés existent déjà depuis le matin, et la production est plus récente que ce que cette release apporterait.

## 1. Le tag demandé est déjà pris

| Élément | Valeur |
|---|---|
| Tag `v2026.12.16-2` | existe, pointe sur `91e6f79` (*fix(deploy): grant app access to published APKs*) |
| Release `v2026.12.16-2` | publiée le 16/12 à 11 h 57 (heure locale), titre « Semel Savunma – Correctif APK et déploiement » |
| Corps | `[deploy-production]` — correctif des permissions de lecture des APK par le service web et contrôle d'accès intégré au workflow |

Un tag Git est immuable : réutiliser ce numéro demanderait de supprimer puis recréer un tag publié, ce que la mission de synchronisation interdit (« aucune suppression sans autorisation ») et qui rendrait deux versions différentes indiscernables.

## 2. La production est déjà plus récente

| Tag | Commit | Date | Déploiement |
|---|---|---|---|
| `v2026.12.16-1` | production du matin | 10 h 37 | ✔ |
| `v2026.12.16-2` | `91e6f79` | 11 h 57 | ✔ |
| `v2026.12.16-3` | `1d53303` | 13 h 19 | ✘ échec |
| `v2026.12.16-4` | — | 13 h 46 | ✘ échec |
| `v2026.12.16-5` | — | 14 h 16 | ✔ |
| **`v2026.12.16-6`** | **`a57203c`** — commit de `main` actuel | **15 h 07** | **✔ succès complet** |

Contrôle de la production après le déploiement de `v2026.12.16-6` :

```
GET https://semelsavunma.com.tr/api/health
{"ok":true,"uptime":1824,"db":{"status":"ok","applied":56,"expected":56}}
GET https://semelsavunma.com.tr/blog      → 200
```

Les **56 migrations** sont appliquées en production, y compris 0052 (blog), 0053 (terminologie) et 0054 (colonnes ukrainiennes). La base et le code sont donc à jour.

## 3. Ce que j'ai fait à la place

- Aligné `main` local sur `origin/main` (`a57203c`), qui était en retard de 3 commits (sauvegardes hors site, métadonnées de release, découpage du sitemap institutionnel).
- Vérifié avant de proposer quoi que ce soit : `tsc --noEmit` sans erreur, **253 tests** sur 20 fichiers passés, contrôle du journal de migrations (56 migrations, base `v2026.12.16-1`) et i18n à 6 langues.
- Écarté un commit local qui supprimait l'écran admin « qualité terminologique » ; état de travail conservé dans `git stash` (4 entrées), rien de perdu.
- **Aucun tag, aucune release, aucun push** : la production n'a pas été touchée par cette session.

## 4. Prochaine version disponible

Le numéro libre suivant est **`v2026.12.16-7`**. Il ne se justifie que s'il y a du code nouveau à publier : `main` est actuellement identique à ce qui tourne en production (`a57203c`). Les modifications de travail non commitées (cookie, catalogue, écran qualité terminologique) n'ont pas été relues ni validées ; elles demanderaient d'abord leurs tests.
