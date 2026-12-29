# Recette issue #77 — preuve de restauration hors serveur

## Cadre

- Depot : `D:\Codex-Semel\qa-77-restore-fixture`
- Branche : `qa/77-restore-fixture` (suit `origin/qa/77-restore-fixture`)
- Commit local : voir le rapport final de ce lot (`Refs #77`)
- Aucun acces au VDS, a Backblaze B2, aux cles reelles ni aux donnees client.
- Donnees uniquement fictives et chiffrees en local.

## Objectif

Prouver qu'une sauvegarde fictive chiffree peut etre verifiee et restauree
sur une machine isolee, sans toucher a la production. Verifier aussi que
les cas d'echec bloquent la validation.

## Fichiers modifies

- `scripts/restore-proof-fixture.sh` : ajout d'une file de courriels de test.
- `scripts/restore-proof-offserver.sh` : verification de `quote_mail_queue`.
- `scripts/restore-proof.test.mjs` : test de fichier absent, test de mauvaise cle portable.
- `docs/recette-77.md` : ce document.

## Commandes executees

```bash
node --test scripts/restore-proof.test.mjs
python3 -B scripts/test_backup_freshness.py
bash -n scripts/restore-proof-fixture.sh
bash -n scripts/restore-proof-offserver.sh
```

## Resultats

- `node --test scripts/restore-proof.test.mjs` : 9 tests passes, 0 echec.
- `python3 -B scripts/test_backup_freshness.py` : 16 tests passes, 0 echec.
- Verification syntaxique des scripts : OK.

Cas couverts par les tests isoles :

- fichier principal absent : blocage avec `Archive absente ou vide.` ;
- empreinte SHA-256 absente ou differente : blocage ;
- mauvaise cle de dechiffrement : blocage avec `Dechiffrement impossible` ;
- archive principale contenant les octets de la mediatheque : blocage ;
- nombre de migrations different de l'attendu : blocage ;
- table cle absente apres restauration : blocage ;
- mediatheque vide avec archive medias fournie : blocage ;
- sauvegarde ancienne : `check-backup-freshness.py` renvoie `stale` et code retour 2 ;
- restauration complete : `PREUVE_RESTAURATION_OK`, migrations, tables, mediatheque, echantillon et courriels de test.

## Preuves anonymisees

Sortie reussie attendue du script de restauration :

```text
PASS: registre de migrations restaure (62 entrees).
PASS: tables cles presentes.
PASS: mediatheque restauree (3 objets, 1024 octets).
PASS: echantillon de piece jointe lisible (512 octets).
PASS: photos d'expedition privees restaurees (2 pieces).
PASS: courriels de test restaures (2 messages, 1 envoyes).
PREUVE_RESTAURATION_OK
```

Le journal d'activite reel (`maintenance.log`, `last-run.log`) et les secrets ne sont pas publies. Aucun destinataire reel n'est utilise : les messages de test utilisent `@example.invalid`.

## Alertes sans destinataire reel

Les alertes sont des statuts et libelles GitHub (resume d'etape, codes retour,
`SCHEDULE_OFF`, `BACKUP_PREREQUISITES_UNCONFIRMED`). Aucun courriel n'est
envoye par ces tests. Le controle de fraicheur renvoie `missing`, `partial`,
`stale` ou `unavailable` sans identifiant client.

## Blocages et limites

- Le script reel hors serveur n'a pas ete execute sur ce poste Windows : il
  necessite Linux, PostgreSQL 17, Restic et une archive chiffree reelle.
- Le chef de projet doit executer `restore-proof-offserver.sh` sur une machine
  isolee avec une archive fictive ou reelle autorisee.
- Aucune activation de sauvegarde, aucun transfert distant et aucun acces
  production n'a ete fait.
- La preuve complete Restic de bout en bout reste a faire selon la procedure
  de `docs/production-backups.md`.
```