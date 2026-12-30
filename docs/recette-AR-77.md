# Recette AR #77 — vérifier la récupération des mails

Lot AR · vérification de la récupération du courrier · priorité P0.
Branche locale `qa/30-ar-courrier-restauration`, base `dbfa9194`.

Aucun compte réel, aucune connexion IMAP, aucun accès B2, aucun envoi.
Toutes les données du test sont fictives (adresses en `.test`).

## 1. Format de stockage actuel du courrier

Le courrier n’est **pas** dans PostgreSQL. Il est stocké en Maildir sur le
VDS, dans `/var/vmail/semel`, avec deux boîtes : `info` et `contact`.

- `scripts/semel-inbound.sh` crée `base=/var/vmail/semel`, puis
  `contact/`, `info/` et `info/.Rejets/`, chacun avec `cur/`, `new/` et
  `tmp/`, en `0700`, propriétaire `semelmail`. `info/subscriptions` contient
  `Rejets`.
- Dovecot 2.3 sert IMAP avec `mail_location = maildir:$base/%n` ; Postfix
  virtuel remet `contact@` vers `contact/`, `info@` vers `info/`,
  `no-reply@` vers `info/.Rejets/`, `postmaster@` et `abuse@` vers `info/`.
- Le lecteur applicatif `scripts/mail_bridge.py` lit ces Maildir en lecture
  seule (`MAIL = /mail`, monté depuis `/var/vmail/semel` en `ro` par
  `docker-compose.production.yml`). Il parcourt `new/` et `cur/` de la boîte
  et de ses sous-dossiers, sans jamais marquer un message comme lu.
- L’état du pont (messages envoyés, pièces jointes envoyées, carnet
  d’adresses) est un SQLite séparé : volume `mail_sent` monté sur `/state`
  (`sent.sqlite3`). Il n’est pas dans `/var/vmail/semel`.
- La sauvegarde quotidienne (`docs/production-backups.md`) ne couvre que
  PostgreSQL et la médiathèque. Elle « ne mesure ni ne copie les boîtes aux
  lettres du VDS ». La copie de `/var/vmail/semel` et des configurations
  (`/etc/dovecot`, `/etc/postfix`, `/etc/semel-inbound`) reste à prévoir,
  chiffrée et indépendante de PostgreSQL.

## 2. Ce que le test reproductible vérifie

Utiliser Python 3.12 ou une version plus récente pour cette recette. Vérifier la présence de `tarfile.data_filter` avant le test. Conserver le filtre d’extraction même si une ancienne installation Python ne le prend pas en charge. Sur Windows, le contrôle des droits POSIX doit être repris sous Linux.

Fichier : `scripts/test_mail_restore_ar.py` (bibliothèque standard et
lecteur réel `scripts/mail_bridge.py`, aucune dépendance installée).

```bash
cd D:/Codex-Semel/30-ar-courrier-restauration
python3 -B -m unittest discover -s scripts -p 'test_mail_restore_ar.py' -v
```

Le test crée un dossier temporaire privé (`0700`) contenant :

- `vmail/info` et `vmail/contact`, avec `new/`, `cur/`, `tmp/`, les fichiers
  Dovecot (`dovecot.index`, `dovecot-uidlist`, `subscriptions`) et
  `info/.Rejets/` ;
- quatre messages fictifs : un message `info` avec pièce jointe `notes.txt`
  (MIME multipart, base64), un message `contact`, un retour dans
  `info/.Rejets`, et un second exemplaire du message `info` dans `cur/` ;
- une copie `courrier-77.tar` obtenue par `tarfile` (équivalent local de la
  copie de `/var/vmail/semel`), puis une restauration dans un dossier vide.

Contrôles exécutés :

| # | Contrôle | Résultat |
|---|----------|----------|
| 1 | Sauvegarde puis restauration locale : empreintes SHA-256 et tailles identiques pour les 8 fichiers ; le lecteur réel liste les deux boîtes (3 messages dans `info`, 1 dans `contact`) | OK |
| 2 | Pièce jointe : nom, type MIME, taille et SHA-256 identiques après restauration ; `downloadAttachment` rend les mêmes octets ; une pièce jointe abîmée est signalée (`attachments` vide, `attachments_limited` vrai) et le message reste lisible | OK |
| 3 | Droits : l’extraction ne doit pas élargir les modes (`0700` dossiers, `0600` fichiers) | Ignoré sous Windows (modes POSIX non vérifiables) ; actif sous Linux |
| 4 | Séparation des boîtes : identifiants distincts et dérivés du nom de la boîte ; un identifiant de `info` ne se lit pas depuis `contact` ; `.Rejets` n’appartient qu’à `info` ; aucun message de `contact` dans `info` | OK |
| 5 | Archive corrompue, tronquée ou qui n’est pas une archive : refus avant écriture, dossier de restauration vide, aucun fichier exploitable | OK |
| 6 | Membre avec traversée (`../`) ou lien symbolique : refus avant écriture | OK |
| 7 | La copie ne modifie pas la source (empreintes avant/après identiques) et un message livré après la copie n’entre pas dans l’instantané | OK |

Résultat de l’exécution du 30 décembre 2026 (Windows, Python 3.15.2) :
`Ran 8 tests`, `OK (skipped=1)`. Le test ignoré est le contrôle des modes
POSIX, à rejouer sur Linux.

Le test `test_mail_bridge.py` (38 tests) et `test_mailbox_notices.py`
(3 tests) restent verts sur cette branche ; ils ne sont pas modifiés.

## 3. Limites et différences avec une restauration réelle hors serveur

Le test ci-dessus est **local et simulé**. Il ne remplace pas l’exercice
réel décrit dans `docs/production-backups.md` (preuve de restauration
hors serveur) :

1. **Pas de copie réelle de `/var/vmail/semel`** : le tar est fabriqué à
   partir d’un jeu fictif. Il ne mesure ni le volume réel, ni la durée de
   copie, ni le comportement de Postfix/Dovecot pendant la copie
   (message livré pendant la copie, fichiers `.tmp` en cours d’écriture,
   `dovecot.index` modifié).
2. **Pas de chiffrement ni d’empreinte de transport** : la copie de
   production doit être chiffrée (par exemple `openssl enc` ou Restic) avec
   un `.sha256` de référence, et la restauration doit vérifier cette
   empreinte avant de déchiffrer. Le test local compare un manifeste
   interne mais ne déchiffre rien.
3. **Pas de Dovecot ni de Postfix** : le test branche le lecteur
   `mail_bridge.py` sur la copie restaurée, sans IMAP, sans socket, sans
   TLS. Une restauration réelle doit remettre les fichiers en place avec
   le bon propriétaire (`semelmail`, uid/gid du VDS), les bons modes, puis
   redémarrer Dovecot et vérifier une connexion IMAPS réelle (à faire hors
   réseau de production, sur hôte isolé).
4. **Pas de B2** : aucune archive n’est téléchargée ni envoyée. La
   récupération depuis Backblaze B2 (`restic restore --verify`, versions
   masquées, clé limitée au compartiment) reste à documenter.
5. **Pas de contrôle croisé avec PostgreSQL** : la file des devis
   (`quote_mail_queue`), les médias et le registre de sauvegarde sont
   restaurés par un autre exercice (#77, `restore-proof-offserver.sh`). Une
   restauration complète doit vérifier que les deux lots (base et courrier)
   proviennent du même instantané et que les références coïncident.
6. **Windows** : un suffixe Maildir `:2,S` est un flux de fichier NTFS et
   ne peut pas être créé comme fichier ordinaire. Le test n’utilise donc
   pas de suffixe ; les modes POSIX et l’extension `tar` avec
   propriétaire ne sont vérifiés que sous Linux.
7. **SQLite d’état** : `sent.sqlite3` (volume `mail_sent`) n’est pas dans
   le tar. Le test recrée une base d’état vide, ce qui suffit pour la
   lecture, mais une restauration réelle doit aussi sauvegarder ce volume
   si l’historique des envois et les pièces jointes envoyées doivent être
   récupérés.
8. **Aucun envoi, aucune réception** : le test ne valide ni la soumission
   SMTP ni la livraison. Il valide uniquement la conservation des octets et
   la lecture après restauration.

## 4. Reproduction

```bash
# depuis D:/Codex-Semel/30-ar-courrier-restauration
python3 -B -m unittest discover -s scripts -p 'test_mail_restore_ar.py' -v
```

Sous Linux, le contrôle des droits (case 3) s’exécute au lieu d’être
ignoré. Aucun dossier n’est créé dans le dépôt : tout reste sous
`tempfile.gettempdir()` et est supprimé à la fin.
