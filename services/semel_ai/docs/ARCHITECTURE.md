# Architecture technique

## Choix

Pour démarrer sur le VDS actuel (2 vCPU, 4 Go RAM, 40 Go disque, Ubuntu et autres services existants), le socle est volontairement léger : FastAPI / Python, interface HTML-CSS-JavaScript sans build Node, SQLite WAL, worker Python distinct. Ce choix remplace provisoirement React et PostgreSQL annoncés dans la discussion : moins de processus, déploiement plus simple et tests réalisables. Une migration vers PostgreSQL devient prioritaire si plusieurs workers ou une charge concurrente sont nécessaires. Le stockage SQLite doit être local au serveur, pas sur NFS.

```
Administrations CML / Leopardo                 Navigateur responsable
      serveur backend (clé API)                  session + CSRF
                 \                                 /
                HTTPS / proxy inverse existant
                              |
                        web FastAPI :8087
                              |
                        SQLite WAL /data
                              |
                   worker unique (20 s / boucle)
                     /        |            \
         Ollama / IA    SMTP + IMAP TLS    journal
              |
       modèle interchangeable

Recherche : web FastAPI -> SearXNG privé -> résultats d'organisations
```

## Modèle de données

- users, members, sessions : identité, appartenance et sessions.
- workspaces : description produit, identité d'envoi, signature, langue et préférences.
- contacts, suppression : sources vérifiées et exclusions par espace.
- campaigns : objectif et état active/paused.
- messages : brouillons, approbation, planification, copie finale et identité figée, état, corrélation et éventuelle relance.
- draft_jobs : génération asynchrone, relances proposées et état de traitement.
- research_plans, prospects : recherche récurrente, URL source et résultats dédoublonnés.
- worker_state : état de la synchronisation de chaque espace.
- replies, imap_cursor : réponses corrélées, curseur de lecture IMAP.
- feedback : notes humaines récentes.
- audit, api_keys : historique et accès intégrés.

## États

```
draft -> queued -> simulated -> draft (nouvelle validation requise)
                -> sending -> sent (acceptation par SMTP)
                           -> uncertain (réconciliation humaine)
draft / queued / simulated -> cancelled
```

Un message approuvé en simulation garde son mode initial, même si SEND_MODE passe ultérieurement à live. Un message approuvé et planifié n'est plus éditable. Une décision transparente doit passer par annulation et nouvelle préparation (la v0.2 limite un premier brouillon par campagne et contact).

Les tâches IA créent uniquement des brouillons : pending -> generating -> done/failed. Une interruption pendant generating nécessite intervention, La v0.2 reprend les générations interrompues (trois tentatives maximum après interruptions) ; les messages SMTP en cours deviennent incertains et ne sont jamais réémis automatiquement.

## IA

Le fournisseur est configurable : Ollama par défaut ou API compatible OpenAI en opt-in. Qwen3:4b est un choix initial, configurable. Aucun appel direct du modèle à SMTP ni à IMAP. Le modèle reçoit uniquement les champs de contexte professionnel, les consignes de l'espace et les dix dernières notes. Il ne reçoit pas d'identifiants de messagerie, ni les réponses IMAP intégrales. Toute donnée externe est un contexte non fiable. Une génération reste un brouillon ; la validation humaine est obligatoire car le modèle peut inventer ou produire des erreurs.

L'apprentissage est une mémoire contextuelle, pas un fine-tuning ni une garantie d'amélioration. Les métriques et évaluations permettront, sur 1–3 mois, de comparer les approches par segment et d'ajuster les consignes.

## Sécurité : implémentée et limites

- SHA-256 des jetons et clés API, scrypt salé pour les mots de passe, cookies HttpOnly / SameSite Strict / Secure en production, CSRF sur les opérations de session et expiration de session de 12 h.
- Accès par workspace contrôlé à chaque route, clés d'intégration limitées au périmètre et non habilitées à valider.
- Limitation mémoire des tentatives de connexion (une seule instance web), limitation réelle à 1 Mo du corps HTTP, en-têtes de sécurité. Limiter aussi les requêtes au proxy.
- TLS obligatoire pour SMTP et IMAP. Secret de messagerie mappé par ID d'espace sur fichier local en lecture seule. Pas de mot de passe dans la base.
- Port application en boucle locale, Ollama et SearXNG non exposés. Configurer un réseau privé pour un moteur distant.
- Audit des événements métier, mais pas de journal inviolable. Les données et sauvegardes restent lisibles par l'administrateur du serveur.
- SMTP et mise à jour de base ne sont pas atomiques, pas de garantie exactly-once. En cas de panne: état uncertain/sending, blocage des envois de l'espace, diagnostic manuel. Un message en cours peut partir malgré une suspension concurrente.
- Préproduction requise : tests de sécurité, durcissement Ubuntu, isolation réseau, sauvegardes chiffrées, validation de la MFA, politique de rétention et supervision des accès, contrôles de respect des préférences. Ne pas considérer la v0.3 prête à un accès Internet public sans revue.

## Durcissement v0.3

- Migration SQLite v3 additive : journal des notifications de livraison, date de tentative SMTP, qualification des réponses et MFA.
- Les réponses DSN structurées sont associées par espace, identifiant du message et adresse du destinataire. Un échec définitif exclut le contact ; un retard connu bloque la préparation/l'envoi futur jusqu'au signal de livraison corrélé. Les refus SMTP explicites n'engendrent pas de réessai automatique. Les résultats ambigus exigent une revue manuelle.
- Les statistiques distinguent simulation, tentative SMTP, acceptation SMTP, réponse et rapports DSN. Pas de pixel de suivi ou de conclusion sur la lecture.
- La validation groupée réutilise la validation individuelle ; transaction SQLite unique et vérification du destinataire exact, du contenu, de l'expéditeur et du mode. Le worker conserve les limitations et vérifications finales.
- MFA TOTP locale optionnelle : clé Fernet distincte de la base, codes de récupération aléatoires hachés à usage unique, refus des codes déjà utilisés. Limitation de tentatives dans le processus web unique, à compléter au niveau proxy. Sauvegarder la clé séparément ; révoquer les sessions lors du changement MFA.
- Rétention : commande CLI de minimisation partielle par espace et ancienneté. Elle préserve les exclusions et les métadonnées nécessaires au suivi. Elle ne constitue pas un effacement complet ni une procédure de droit d'accès.
- Les notes humaines sont priorisées par campagne dans la mémoire de préparation. Le modèle n'est pas réentraîné et ne gagne pas de droit d'envoi.

## Durcissement v0.4

- Schéma v4 additif, portée et expiration des clés d'intégration, suspension par espace, empreinte du compte IMAP. La vérification d'autorisation est répétée dans la transaction métier et après les appels externes des actions en deux phases.
- L'identité d'expédition et le contenu final sont contrôlés une nouvelle fois avant la transmission. Mise en pause de l'espace ou changement d'identité/signature révoque les validations planifiées ; les opérations SMTP déjà commencées restent irréversibles.
- Le curseur IMAP associe compte, INBOX, UIDVALIDITY, UID. L'ancien curseur est relu au changement de compte ou suite à migration. Les conflits évidents de boîte et d'adresse entre espaces live sont bloqués ; les alias équivalents nécessitent le contrôle de configuration du fournisseur.
- Bornes de préparation IA et recherche pour limiter les ressources, dernière note humaine par message dans la mémoire de génération, historique complet conservé pour audit.
- Sauvegarde SQLite privée dès sa création, vérification d'intégrité, publication sans écrasement. La disponibilité web n'est pas déclarée saine avec un schéma incompatible.
