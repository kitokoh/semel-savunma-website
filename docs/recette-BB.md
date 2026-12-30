# Recette BB · #191 — Préparation de la route webmail d'équipe (fichiers temporaires seuls)

Lot BB · P1 « Webmail après mise à jour ». Branche locale `qa/30-bb-mail-web`,
base `cfa5231e`, dossier `D:\Codex-Semel\30-bb-mail-web`. Aucun secret, aucune
donnée réelle, aucun accès à la production, aucun envoi, aucun push, aucune
fusion, aucun déploiement, aucune configuration réelle modifiée. Les dépendances
partagées n'ont pas été réinstallées.

## 1. Périmètre

Deux fichiers sont concernés :

- `scripts/prepare-webmail-team-caddy-route.py` — outil réel de préparation du
  `Caddyfile.production` d'une release non encore active (lecture seule sur
  tout ce qui n'est pas le fichier cible de la release) ;
- `scripts/test-prepare-webmail-team-caddy-route.py` — recette.

La recette n'exerce que la fonction pure `assemble(base, source, token)`, la
fonction `policy_ok(document)` et la validation d'arguments de `run()`. Tout se
passe en mémoire ou dans un dossier temporaire (`tempfile.TemporaryDirectory`) ;
le fichier `Caddyfile.production` du dépôt n'est lu qu'en fixture, jamais écrit.
Le seul chemin réel cité par le code (`/opt/semel/releases/...`) est hors de ce
poste ; aucune lecture n'y est tentée.

## 2. Ce qui a été vérifié

| # | Scénario | Attendu | Constat |
|---|---|---|---|
| 1 | Deux hôtes mail `.com` et `.com.tr` | Le bloc `mail.semelsavunma.com, mail.semelsavunma.com.tr` reste identique, la redirection `@open_mail` et `respond 404` restent | **conforme** : bloc conservé octet pour octet dans le fichier préparé |
| 2 | Routes du site | Blocs `semelsavunma.com, www.semelsavunma.com`, `www.semelsavunma.com.tr, semelsavunma.com.tr`, `(semel_mail_entry)`, `(mailbox_upload_limit)`, `(order_file_access)`, `193.111.76.178` inchangés | **conforme** : tous présents, le bloc `193.111.76.178` reste en tête de sa queue de fichier |
| 3 | Absence de route webmail existante | Le bloc délimité `SEMEL approved webmail team routes begin/end` est ajouté une seule fois, à la fin | **conforme** : un seul bloc, aucun bloc de secours résiduel |
| 4 | Présence de la route de secours (`FALLBACK`) | La route `import semel_mail_entry` est remplacée par le bloc approuvé (garde-cadre `SAMEORIGIN` sur `webmail`, `DENY` sur `auth`) | **conforme** : `FALLBACK` absent, `SAMEORIGIN` présent une fois, `DENY` une fois |
| 5 | Exécution répétée | Deux passages successifs donnent le même fichier | **conforme** : égalité octet pour octet, un seul marqueur de début |
| 6 | Retour à la version précédente | Restaurer les octets d'origine puis réappliquer redonne exactement l'état préparé | **conforme** |
| 7 | Aucun fichier temporaire ne subsiste | Le dossier temporaire ne contient que `Caddyfile.production` après le remplacement atomique | **conforme** |
| 8 | Base vide ou sans hôte webmail | Le bloc est ajouté sans toucher au reste | **conforme** |
| 9 | Cas invalides | `ValueError` sur source altérée, jeton invalide, hôte sans route, route de secours doublée ou commentée, bloc déjà présent avec secours, bloc dupliqué, garde-cadre altéré, marqueur de fin seul, hôte en majuscules | **conforme** : 10 cas rejetés |
| 10 | Arguments de `run()` | `ValueError` sans argument, avec argument non-release, avec plusieurs arguments, avec un fichier hors motif `Caddyfile.production` | **conforme** |
| 11 | Politique d'authentification (`policy_ok`) | Accepte la politique exacte (deux facteurs, socket privé, cookie `semel_webmail_gate`) | **conforme** |
| 12 | Politique dégradée ou dupliquée | Rejet de `one_factor`, `default_policy: bypass`, autre groupe, TOTP désactivé, écoute TCP, cookie renommé, clé YAML dupliquée, règle supplémentaire, document vide ou non YAML | **conforme** |

Commande de recette :

```
python -B scripts/test-prepare-webmail-team-caddy-route.py
```

Résultat : **18 tests, OK** (les 6 tests d'origine + 12 tests de la recette BB ;
`test_lecture_fichier_proprietaire_si_posix` est ignoré sur Windows, exécuté sur
Linux).

## 2.1 Bac Linux simulé (conteneur `python:3.12-alpine`, réseau coupé)

Pour couvrir `read_owned()` et `run()`, la recette a été relancée dans un
conteneur Linux éphémère sans réseau (`docker run --rm --network none`), avec
les fichiers du dépôt montés en lecture seule. Le conteneur est jeté à la fin,
aucun volume ne survit, aucune configuration réelle n'est touchée.

| # | Scénario (bac Linux) | Constat |
|---|---|---|
| 13 | `read_owned()` fichier root, mode exact 0644 | **conforme** : contenu lu, taille bornée respectée |
| 14 | `read_owned()` mauvais mode, taille dépassée, lien symbolique, fichier d'un autre uid | **conforme** : `unsafe file identity` / `unexpected resolved file` |
| 15 | `run()` marqueur absent | **conforme** : `Webmail preservation not opted in; release left unchanged.` |
| 16 | `run()` chemin release valide (Linux) | **conforme** : le motif correspond, la fonction s'arrête au contrôle du marqueur |
| 17 | `run()` prérequis complets (marqueur, source, sockets Unix, release non active) | **conforme** : bloc approuvé écrit, `FALLBACK` retiré, base conservée |
| 18 | `run()` exécution répétée | **conforme** : `Previously approved SEMEL webmail routes present in release; unchanged.` |
| 19 | `run()` retour version précédente puis réapplication | **conforme** : octets identiques au premier passage |
| 20 | `run()` release active (`/opt/semel/current` pointe dessus) | **conforme** : `refusing an active release file`, fichier intact |
| 21 | `run()` dossier marqueur 0777, marqueur 0644, socket absent, release 0666 | **conforme** : quatre refus distincts, aucun fichier modifié |
| 22 | `policy_ok()` dans le bac Linux, `PyYAML` 6.0.4 embarqué (copie du paquet `yaml` pur Python sur le poste, montée en lecture seule dans `/py`, `PYTHONPATH=/py`) | **conforme** : la suite complète passe aussi dans le conteneur (`Ran 18 tests … OK`) |
| 23 | Syntaxe Caddy (`caddy:2.11.9-alpine`, `caddy validate --adapter caddyfile`, réseau coupé) sur trois fichiers préparés par `assemble` : route de secours remplacée, route absente, version précédente | **conforme** : `Valid configuration`, code 0 pour les trois ; `caddy adapt` donne `auth.webmail.semelsavunma.com.tr` en `DENY`, `webmail.semelsavunma.com.tr` en `SAMEORIGIN`, et le couple `mail.semelsavunma.com, mail.semelsavunma.com.tr` inchangé |

Avertissement de formatage (`caddy fmt`) présent dès le Caddyfile de
production d'origine (indentation par espaces) : il ne vient pas de la
préparation et n'empêche pas la validation.

`policy_ok()` n'a pas été exercé dans la première relance du bac (module `yaml`
absent de l'image et réseau coupé). Il l'a été ensuite avec une copie du paquet
`yaml` pur Python du poste montée en lecture seule dans le conteneur, sans
réseau ni installation : les 18 tests passent dans le bac Linux. Le chemin
`/opt/semel/...` et les sockets du bac sont créés dans le conteneur jetable,
jamais sur le poste.

## 3. Limites de la recette

1. **Poste Windows** : `os.geteuid` et `os.O_NOFOLLOW` n'existent pas sous
   Windows ; `read_owned()` et la branche « marqueur présent » de `run()` y sont
   ignorées et n'ont été exercées que dans le bac Linux du §2.1.
2. **Chemin de release** : sur Windows, `Path("/opt/semel/...")` réécrit les
   séparateurs en `\`, le motif de `run()` ne correspond plus et la fonction
   lève `ValueError` avant le contrôle du marqueur. Ce comportement est
   verrouillé par le test 10 ; il n'est pas représentatif d'un hôte Linux.
3. **Validation syntaxique Caddy** : faite dans le bac Linux avec l'image
   `caddy:2.11.9-alpine` (`caddy validate` / `caddy adapt`, réseau coupé) sur
   trois fichiers fictifs préparés par `assemble` (§2.1, ligne 23). Le poste
   Windows n'a pas de binaire `caddy` installé ; la validation n'y est pas
   rejouable hors conteneur. `caddy fmt` signale l'indentation par espaces,
   comme sur le Caddyfile d'origine.
4. **Pas de vérification réseau ni de production** : aucun `systemctl` réel,
   aucune requête HTTP ; les services `semel-webmail-team` et
   `semel-webmail-https-beta-03` ne sont pas observés. Les sockets du bac Linux
   sont des sockets Unix fictifs créés dans le conteneur jetable.
5. **Écriture atomique simulée** : la recette reproduit le motif
   `mkstemp` + `os.replace` de `run()` dans un dossier temporaire, mais ne
   teste pas les échecs disque (Espace insuffisant, `fsync`, permissions).
6. **Hôte `webmail.semelsavunma.com` (sans `.tr`)** : il n'est ni géré ni
   modifié par l'outil, qui ne connaît que `webmail.semelsavunma.com.tr` et
   `auth.webmail.semelsavunma.com.tr`. Le fichier de production ne contient
   pas ce bloc ; la recette ne le crée pas.
7. **Le seul marqueur réel n'est pas lisible ici** : `SOURCE_SHA` est une
   constante du script ; la recette la remplace par le hachage de la source
   fictive de test. Le hachage de la source réellement approuvée en production
   reste à confirmer côté VDS.
8. **`policy_ok()` dans le bac Linux** : exercé avec une copie locale du paquet
   `yaml` pur Python montée en lecture seule (pas d'installation, pas de
   réseau) ; `PyYAML` 6.0.4 côté poste Windows.

## 4. Blocages

Aucun blocage pour la mission demandée (tests en fichiers temporaires, commit
local). Les vérifications qui exigent un hôte Linux, les services webmail ou la
production restent hors de ce lot et hors de ce poste.
