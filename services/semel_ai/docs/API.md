# Intégration API multi-entreprises

Les routes sont préfixées par /api/w/{workspace_id}. Pour une intégration, créer une clé API dans l'espace : transmission HTTP Authorization: Bearer **clé**, depuis le backend du site uniquement. Aucune clé intégrée ne peut confirmer un destinataire ou valider un envoi. Le responsable utilise l'interface web. Pour un onglet, lien vers le portail HTTPS de l'application; SSO non implémenté.

## Exemple (depuis le serveur du site)

```bash
export OUTREACH_URL=https://outreach.example.org
export WORKSPACE_ID=1
# OUTREACH_KEY à lire depuis la gestion de secrets.
curl -fsS -H "Authorization: Bearer $OUTREACH_KEY" "$OUTREACH_URL/api/me"
curl -fsS -H "Authorization: Bearer $OUTREACH_KEY" "$OUTREACH_URL/api/w/$WORKSPACE_ID/overview"
curl -fsS -X POST -H "Authorization: Bearer $OUTREACH_KEY" -H "Content-Type: application/json" \
 "$OUTREACH_URL/api/w/$WORKSPACE_ID/campaigns" \
 -d '{"name":"Présentation produit","objective":"Contacter les organisations sélectionnées et vérifiées"}'
```

## Routes principales

| Méthode | Chemin relatif à /api/w/{workspace_id} | Fonction |
|---|---|---|
| GET | /overview | Compteurs |
| GET / POST | /contacts | Liste / création non vérifiée |
| POST | /contacts/import | CSV (100 lignes max) |
| POST | /contacts/{id}/verify | Responsable humain : source, basis, confirmed |
| POST | /suppress | Responsable humain : email, reason |
| GET / POST | /campaigns | Liste / création : name, objective |
| POST | /campaigns/{id}/status | Responsable humain : active/paused |
| GET / POST | /messages | Messages / nouveau brouillon |
| PUT | /messages/{id} | Modifier brouillon : subject, body |
| GET | /messages/{id}/preview | Contenu final |
| POST | /messages/{id}/approve | Responsable humain : iso scheduled, confirmed, reviewed_body, reviewed_subject, reviewed_recipient, reviewed_sender, reviewed_sender_name, reviewed_mode (simulation/live) |
| POST | /messages/{id}/cancel | Responsable humain |
| POST | /messages/{id}/reset | Responsable humain : simulé -> brouillon |
| POST | /messages/{id}/reconcile | Responsable humain : résultat d'incident documenté |
| GET / POST | /draft-jobs | Suivi / génération max 10 via campaign_id, contact_ids |
| GET | /replies | Réponses |
| POST | /feedback | Responsable humain : message_id, rating (-1/1), note |
| POST | /research | query : résultats organisationnels |
| GET / PUT | /settings | Paramètres (PUT responsable) |
| GET / POST | /keys | Clés : responsable |
| POST | /keys/{id}/revoke | Responsable |
| GET | /audit | Responsable |

Pour créer un brouillon via IA : {"campaign_id":1,"contact_id":2,"generate":true}. En rédaction manuelle : fournir subject et body. Pour relance : ajouter parent_id du message initial, au moins sept jours après acceptation SMTP et aucune réponse.

Pour une génération asynchrone : {"campaign_id":1,"contact_ids":[2,3,4]}. Le worker prépare les brouillons, pas d'envoi.

La connexion utilisateur se fait via POST /api/login avec email/password, cookie de session HttpOnly et en-tête X-CSRF-Token sur opérations mutantes. Les clés API ne remplacent pas les sessions humaines. GET /api/openapi.json expose le schéma technique.

## Nouveautés v0.2

| Méthode | Route relative | Fonction |
|---|---|---|
| GET | /prospects | Organisations trouvées, dédoublonnées |
| POST | /prospects/{id}/contact | Session humaine : source, organisation, adresse professionnelle, confirmation ; contact non vérifié |
| POST | /prospects/{id}/archive | Archive un résultat |
| GET / POST | /research-plans | Liste / création de recherches récurrentes (responsable pour création) |
| PUT | /research-plans/{id} | Activer/suspendre (responsable) |
| PUT | /campaigns/{id}/automation | auto_followup booléen (responsable) |
| GET | /worker-status | Dernier passage et état IMAP |
| POST | /draft-jobs/{id}/cancel | Annulation d’une génération (responsable) |
| DELETE | /members/{id} | Retirer d’un espace (administrateur global) |

Routes globales : POST /api/account/password (current_password, new_password), POST /api/users/{id}/disable (disabled booléen, administrateur global). La désactivation et la modification du mot de passe invalident les sessions et les validations planifiées concernées.

Une recherche récurrente prend {"name":"Prospection B2B","query":"Éditeurs de logiciels à Lyon","interval_hours":168}. Un maximum de cinq plans par espace est autorisé ; intervalles de 24, 72 ou 168 heures. Le worker ne vérifie ni n'envoie automatiquement aux organisations trouvées.

## Nouveautés v0.3

| Méthode | Route relative | Fonction |
|---|---|---|
| GET | /analytics | Indicateurs par campagne ; aucune déduction d'ouverture |
| GET | /delivery-events | États de livraison corrélés SMTP/DSN |
| PUT | /replies/{id}/review | Responsable humain : category, note |
| GET | /feedback | Historique des évaluations, responsable humain |
| POST | /approvals/batch | Responsable humain : lot de 1 à 10 validations individuelles, atomique |

Pour la qualification : category = interested, not_interested, neutral, optout ou unreviewed. Une exclusion ne peut pas être annulée depuis cette interface. Les contacts exposent aussi le booléen delivery_hold. La validation individuelle requiert désormais reviewed_recipient, exactement égal au champ recipient de l'aperçu. Les nouvelles validations groupées nécessitent un objet racine confirmed=true, reviewed_mode=simulation ou live, et items (liste). Chaque item contient message_id, confirmed=true, scheduled (ISO 8601 avec fuseau), reviewed_body, reviewed_subject, reviewed_recipient, reviewed_sender, reviewed_sender_name. Toute erreur annule le lot. Les clés API n'ont pas ce droit.

Routes globales (sessions humaines, CSRF) : POST /api/account/mfa/setup (current_password), /api/account/mfa/confirm (code), /api/account/mfa/disable (current_password, mfa_code). La confirmation retourne une seule fois les codes de récupération. Lorsqu'un compte a activé MFA, POST /api/login et POST /api/account/password requièrent aussi mfa_code. L'activation ou la désactivation révoque les sessions et approbations planifiées. GET /api/me expose mfa_enabled et mfa_available. Configuration serveur préalable requise.

## Nouveautés v0.4

- POST /keys accepte scope ("read" = lecture, "prepare" = lecture et préparation) et valid_days (entier 1 à 365 ; défaut 90, ancien client compatible avec scope prepare). Réponse : id, token, scope, expires. GET /keys affiche aussi expired. Les clés v0.3 existantes restent valables dans leur espace sans expiration ; les faire tourner, puis révoquer les anciennes.
- PUT /dispatch : {"paused": true, "confirmed": true}, réservé à un responsable humain. Réponse paused et revoked_approvals. La reprise (paused=false) ne valide aucun brouillon. GET /settings expose dispatch_paused.
- PUT /settings retourne revoked_approvals ; changement d'identité, signature ou langue révoque les validations planifiées.
- Codes HTTP : 401 pour une clé expirée/révoquée ou session révoquée ; 403 si portée insuffisante ; 409 pour état métier incompatible (espace suspendu, contact exclu…) ; 429 pour limite de fréquence ou file IA pleine. Le client ne doit pas répéter automatiquement une écriture ambiguë. Pour 429, attendre et relire l'état.
- Limite mémoire du processus web : 200 requêtes par clé sur 5 minutes, 10 générations synchrones et 6 recherches directes par espace sur 5 minutes. La file de génération est plafonnée à 100 tâches par espace, y compris propositions automatiques. Ces limites ne remplacent pas le proxy de production.
- GET /health donne HTTP 503 si le schéma SQLite n'est pas au niveau attendu.
