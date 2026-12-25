# Sécurité, rôles, rotation et rétention — Novatech AI (civil)

Périmètre : `services/novatech-ai` uniquement. Aucun module du site, du
commerce ou de la prospection n'est concerné.

## 1. Séparation des permissions

| Rôle | Lecture | Création (`POST /v1/jobs`) | Décision |
| --- | --- | --- | --- |
| `owner` (clé de service du tenant) | oui | oui | approve, reject, cancel |
| `operator` | oui | oui | cancel uniquement |
| `reviewer` | oui | non | approve, reject, cancel |
| `reader` | oui | non | non |

- La création et la validation sont portées par des clés distinctes : un
  opérateur ne peut jamais approuver son propre travail.
- Chaque clé est nominative (`key-add TENANT_ID NOM role`) et son identifiant
  (`key:<id>`) est inscrit dans le journal d'événements pour chaque action.
- Une clé ne donne accès qu'à son tenant : toute lecture ou décision sur un
  travail d'un autre tenant renvoie 404.
- Les clés ne sont affichées qu'à la création ou à la rotation. Elles ne sont
  jamais journalisées, ni renvoyées par l'API, ni stockées en clair (seul un
  SHA-256 est conservé).

## 2. Rotation et révocation

Commandes (dans le conteneur API, jamais dans un journal partagé) :

```bash
python -m novatech_ai key-list TENANT_ID
python -m novatech_ai key-rotate TENANT_ID KEY_ID   # nouveau jeton, ancien invalidé
python -m novatech_ai key-revoke TENANT_ID KEY_ID   # clé désactivée
python -m novatech_ai owner-rotate TENANT_ID        # rotation de la clé propriétaire
```

- La rotation remplace immédiatement le jeton : l'ancien renvoie 401.
- La révocation est immédiate pour les nouvelles requêtes ; une requête déjà
  authentifiée peut se terminer (comportement documenté et testé).
- Procédure recommandée : rotation tous les 90 jours, révocation immédiate au
  départ d'une personne ou en cas de fuite suspectée, puis rotation de la clé
  propriétaire si elle a pu être exposée.
- Les jetons sont remis par un canal privé (gestionnaire de secrets), jamais
  par e-mail, ticket ou journal GitHub.

## 3. Rétention

- `retention TENANT_ID --days N` (7 à 3650 jours) liste les travaux terminaux
  éligibles (`approved`, `rejected`, `canceled`, `failed`) plus anciens que N
  jours. Sans `--apply`, rien n'est supprimé.
- `--apply` supprime définitivement ces travaux et leurs événements. Les
  travaux `queued`, `running` et `review` ne sont jamais purgés.
- Politique par défaut proposée : 90 jours pour les travaux terminaux, à
  valider par le responsable avant production. Les sauvegardes doivent suivre
  la même politique (une sauvegarde plus ancienne ne doit pas ressusciter des
  documents purgés).
- Après purge, les anciennes clés d'idempotence ne sont plus connues : une
  même clé pourra créer un nouveau travail.

## 4. Sauvegarde et restauration

1. Arrêter les écritures du service isolé (arrêt du worker et de l'API de
   test) pendant la sauvegarde.
2. `docker compose exec -T db pg_dump -U novatech -Fc novatech > backup.dump`
3. Chiffrer l'archive et la conserver hors du serveur (emplacement privé,
   accès à privilèges limités). Ne jamais publier l'archive ni un extrait de
   données dans un ticket ou un journal.
4. Restaurer dans une base **jetable** :
   `pg_restore -U novatech -d novatech_restore backup.dump`
5. Contrôler : tenants, clés (actives/inactives), travaux, événements,
   permissions par rôle, et un échantillon de résultats.
6. Vérifier la restauration avant toute mise en production et après chaque
   changement de schéma.

## 5. Tests de non-régression d'isolation

`tests/test_security_isolation.py` couvre : séparation des rôles, refus
croisés entre tenants, rotation/révocation, purge bornée au tenant, et
absence de fuite de jeton dans les réponses. Ces tests s'exécutent hors ligne
(SQLite) et en CI (PostgreSQL).
