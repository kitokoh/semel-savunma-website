# Audit technique interne — v0.4.0
16 décembre 2026. Audit ciblé du code existant, non équivalent à un pentest ni une certification.

| Risque constaté | Remédiation v0.4 | Limite / critère restant |
|---|---|---|
| Clés API historiques illimitées | Scope read/prepare, durée 1–365 j, contrôle expiration et revalidation avant action | Clés v0.3 sans expiration compatibles à faire tourner ; droits de lecture couvrent l'espace |
| Révocation pendant une génération/recherche | Recontrôle transactionnel clé/session après appel externe | Limite du contrôle entre appel externe et réponse ; service externe ne peut pas être rappelé |
| Identité/signature change après validation | Révocation des validations existantes, vérification instant t avant SMTP | Une transmission en cours ne peut être rappelée |
| Besoin de suspendre toutes les campagnes d'un espace | Suspension persistante, retrait des validations et reprise explicite, contrôle worker avant SMTP | Le mode serveur de simulation et arrêt du worker demeurent les arrêts d'urgence globaux |
| Ancien UID IMAP d'un autre compte | Empreinte du compte, synchronisation complète au changement ; migration relit l'historique | Les alias de boîte et configurations fournisseur doivent être contrôlés |
| Boîte/adresse partagée entre espaces live | Refus des doublons de compte IMAP ou expéditeur configurés avant réseau | Équivalence des alias non détectée automatiquement, source config privée |
| Appels IA / recherche trop nombreux | Limites par espace et clé, file 100 tâches en attente | Protections de fréquence en mémoire d'une instance web ; proxy requis |
| Évaluations répétées contradictoires | Dernière annotation par message ; historique préservé | Qualité réelle et cohorte de validation à mesurer |
| Sauvegarde cible écrasée ou incomplète | Écriture temporaire privée, intégrité, publication atomique sans remplacement | Chiffrement, externalisation et restauration en préproduction à vérifier |

Référentiels consultés : [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html), [RFC 9051 §2.3.1.1](https://www.rfc-editor.org/rfc/rfc9051.html#section-2.3.1.1) pour l'identité des UID IMAP.

## Risques résiduels
- Vérifier le proxy TLS, la limitation de fréquence persistante et les droits administratifs. Les clés d'intégration ne doivent jamais exposer de données à un navigateur tiers. MFA à activer compte par compte avant réel.
- Revue des dépendances, images Docker et licences, gestion des mises à jour, scan des secrets et vulnérabilités non exécutés dans cet environnement. Images IA/recherche actuellement non épinglées : fixer des versions testées avant production.
- Vérifier la prise en charge des formats de réponse et de DSN spécifiques ; traiter à la main les avis non corrélables et les messages tronqués.
- Contrôle de la délivrabilité, des obligations de contact, de la durée de conservation et du niveau de service réel par les responsables ; absence de certification.
- Un seul worker ; SQLite et pagination bornée adaptées au pilote, mesurer stockage/concurrence. L'arrêt volontaire du web/worker n'arrête pas un courriel déjà accepté SMTP. Pas de promesse de zéro régression.
- Déploiement réel, UI navigateur, intégration native de produits et tests de charge nécessitent le vrai environnement.
