# Recette DV #77 — courrier restauré et pièces jointes

Lot DV · branche `lot/dv-courrier-restauration` · base `854f791e`.

Objectif : vérifier une restauration Maildir fictive avec deux boîtes, le même
nom de fichier dans les deux boîtes, une pièce jointe UTF-8, un courrier sans
pièce et un message abîmé. Le test contrôle les compteurs, les empreintes des
pièces fictives, l'isolation Info/Contact, la seconde lecture après
restauration, le signalement d'une restauration partielle et l'absence
d'écrasement d'un message déjà présent.

Tout est local et fictif : adresses en `.test`, dossier temporaire privé
(`0700`), bibliothèque standard Python et lecteur réel `scripts/mail_bridge.py`.
Aucune boîte réelle n'est ouverte, aucune connexion IMAP/réseau, aucun accès
B2, aucun envoi, aucune clé, aucune donnée client.

## Fichiers du lot

- `scripts/test_mail_restore_ar.py` : essais AR existants conservés, plus les
  cas DV (même nom de fichier, pièce UTF-8, sans pièce, seconde lecture, non
  écrasement, restauration partielle signalée).
- `scripts/test_mail_restore_dv.py` : test isolé DV avec le jeu fictif complet.
- `docs/recette-dv.md` : cette recette et le contrôle humain.

Aucun fichier commun n'est requis : seuls ces trois fichiers du périmètre sont
modifiés ou créés. Les scripts de sauvegarde et le pont de production ne sont
pas modifiés.

## Jeu fictif DV

| Boîte | Fichier Maildir | Contenu | Attendu après restauration |
|-------|-----------------|---------|-----------------------------|
| info | `new/1700000300.partage` | pièce jointe UTF-8 `relevé.txt` (nom normalisé `relev.txt`, 24 octets) et corps UTF-8 | pièce identique, empreinte SHA-256 identique, nom sûr, lecture deux fois stable |
| info | `new/1700000301.abime` | pièce jointe base64 illisible, corps lisible | contenu restauré à l'identique, mais lecteur : `attachments` vide et `attachments_limited` vrai |
| contact | `new/1700000300.partage` | courrier sans pièce, même nom de fichier que info | aucune pièce, `attachments_limited` faux, aucun mélange avec info |

Empreinte SHA-256 de la pièce fictive UTF-8 (24 octets) :
`9b46fd446b41a3c9222a8a34e8153095c7c488dc76e2a21be9dd8548f7aa47b3`.
Compteurs attendus : `info` = 2 messages, `contact` = 1 message ; 5 fichiers
restaurés au total (3 messages et 2 fichiers `dovecot.index`), octets
identiques à la source.

## Commandes de validation

```bash
cd D:/Codex-Semel/equipe-janvier/DV
python -B scripts/test_mail_restore_ar.py -v
python -B scripts/test_mail_restore_dv.py -v
```

Résultats du 1er janvier 2027 (Windows, Python 3.15.2) :

- `test_mail_restore_dv.py` : 4 tests, `OK`, `EXIT_DV=0`.
- `test_mail_restore_ar.py` : 14 tests, `OK (skipped=1)`, `EXIT_AR=0`.
  Le test ignoré sous Windows est le contrôle des modes POSIX (`0700`/`0600`),
  à rejouer sous Linux.

Les tests utilisent des répertoires temporaires sous le dossier temporaire du
système (placer `TEMP` et `TMP` sur D lors de l'exécution locale) et les
suppriment à la fin. Aucun fichier n'est créé dans le dépôt.

## Contrôles vérifiés par le test

1. **Compteurs et empreintes** : compteurs par boîte (`info` 2, `contact` 1),
   nombre de fichiers restaurés et octets identiques à la source ; pièce UTF-8 :
   nom `relev.txt`, type `text/plain`, taille 24, SHA-256 identique, octets de
   `downloadAttachment` identiques.
2. **Courrier sans pièce** : `attachments` vide, `attachments_limited` faux,
   sujet et corps lisibles.
3. **Message abîmé** : les octets restaurés restent identiques à la source,
   mais la lecture signale `attachments_limited` vrai et ne propose aucune
   pièce ; le corps reste lisible. Le bilan de lisibilité passe alors à
   `partial` avec 1 message abîmé.
4. **Deux boîtes isolées** : le même nom de fichier existe dans `info` et
   `contact` avec des empreintes différentes ; les identifiants sont distincts
   et préfixés par la boîte ; lire un identifiant de `info` depuis `contact`
   (et l'inverse) est refusé ; aucun sujet ne passe d'une boîte à l'autre.
5. **Seconde lecture** : relire deux fois, puis avec une nouvelle connexion et
   un nouvel état SQLite, rend exactement le même contenu et les mêmes
   empreintes ; les fichiers restaurés ne bougent pas (le lecteur ne marque
   rien comme lu).
6. **Restauration partielle signalée** : si le manifeste attendu contient un
   fichier absent de l'archive, le bilan vaut `partial`, `complete` faux,
   aucune écriture et le dossier de destination n'est pas créé. Si un message
   restauré est abîmé, le fichier est restauré mais le bilan d'usage reste
   `partial`.
7. **Aucun écrasement** : un dossier de destination déjà existant (vide ou
   contenant un message livré après la sauvegarde) est refusé (`FileExistsError`)
   et son contenu reste strictement identique (empreintes avant/après). Un
   message livré après la copie n'est jamais perdu ni remplacé.

## Contrôle humain après une restauration réelle

À faire sur une machine isolée, jamais sur le VDS ni sur une boîte réelle.

1. Couper le réseau. Utiliser un compte sans privilèges et un dossier
   temporaire privé. Ne jamais restaurer dans une boîte Maildir existante :
   préparer un dossier vide neuf.
2. Vérifier le manifeste et les empreintes de l'archive avant toute lecture.
   Comparer les compteurs de messages par boîte (`info`, `contact`) au relevé
   de sauvegarde.
3. Ouvrir le lecteur sur la copie restaurée. Comparer les empreintes SHA-256
   des pièces jointes à celles attendues, sans afficher le contenu des
   messages réels.
4. Contrôler que les deux boîtes restent séparées : un fichier de même nom dans
   `info` et `contact` doit garder deux contenus distincts, et un identifiant
   d'une boîte ne doit pas se lire depuis l'autre.
5. Faire une seconde lecture (même lecteur puis nouvelle connexion) et vérifier
   que les fichiers n'ont pas changé (empreintes identiques, aucun déplacement
   `new` → `cur`).
6. Si un message est abîmé ou si un compteur/une empreinte diffère : noter
   « restauration partielle », ne pas déclarer la restauration complète,
   consigner l'anomalie sans contenu client et arrêter. Ne jamais écraser le
   message déjà présent dans la boîte active.
7. Si et seulement si tous les contrôles sont complets : remonter la copie à
   son nouvel emplacement, redémarrer Dovecot/Postfix hors production et
   tester une connexion IMAPS isolée. Sinon conserver l'existant et alerter le
   PM.

## Limites

- Le test est local et simulé : pas de vraie archive, pas de chiffrement, pas
  de B2, pas de Dovecot/Postfix/IMAP, pas de contrôle croisé avec PostgreSQL
  (voir le lot DU pour la preuve de restauration hors serveur).
- Sous Windows, les modes POSIX et les suffixes Maildir `:2,S` ne sont pas
  vérifiés ; rejouer le contrôle des droits sous Linux.
- Une copie réelle de `/var/vmail/semel` et la restauration réelle hors
  production restent à documenter et à exécuter par le PM.
- Aucun changement d'interface, de rôle ou de traduction : les tests clavier,
  360/1440 px et les langues FR/TR/EN/AR/RU/UK ne s'appliquent pas à ce lot.
