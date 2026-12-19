# Consolidation SEMEL AI dans le monorepo

## Décision architecturale et provenance — 17 décembre 2026

Dépôt : `kitokoh/semel-savunma-website`. **Dossier canonique : `services/semel_ai/`**. Il n'existe pas de second dossier de prospection à créer. Les composants web et les APK restent inchangés. Les anciens paquets `AI Outreach Engine` sont des livraisons historiques ; ne pas les importer à la racine.

| Source distante examinée | Contenu et décision |
|---|---|
| `feature/semel-ai-local-pilot` (`66ccff0`) | Brouillons locaux, trois langues, aucun envoi et aucune base ; inclus dans le pilote enrichi, pas de module parallèle. |
| `feature/semel-ai-pilot` (`86b0a0c`) | Même `services/semel_ai`, six langues, validation CSV/XLSX, brouillons sourcés ; base de consolidation. |
| AI Outreach Engine (`ec784b3`) | Campagnes, contacts, recherche d'organisations, file de brouillons, approbation, suivi, désinscription, MFA, feedback, sauvegarde. Intégré dans le dossier du pilote. |
| `communication-integration` (`8791286`) | Communications transactionnelles (Postfix/OpenDKIM), boîte de réception planifiée, fil d'activité, alertes web/Android, brouillons marketing Resend. **Domaine complémentaire, ne pas fusionner à l'aveugle dans le module IA**. |
| `main` (`8626393`) | Site et mobile ; aucune copie de `services/semel_ai` à ce SHA, infrastructure de déploiement évolutive. Aucun changement à main dans cette consolidation. |

Les SHA décrivent l'état inspecté, pas l'état de production. Les deux pilotes précèdent main (43 et 34 commits respectivement lors du relevé). La branche communications avait 7 commits exclusifs et 4 commits de retard ; son historique n'a pas été écrasé. Ne pas publier la branche historique au serveur comme version du site.

## Une base, un web, un worker

```
SEMEL/
  client/ server/ mobile/ drizzle/      # inchangés par la consolidation IA
  services/semel_ai/
    engine.py                         # alias de compatibilité vers app.main:app
    contacts.py                       # import CSV/XLSX local, pas de stockage automatique
    check_local.py                    # six langues, vérification locale sur données fictives
    app/                              # un seul moteur web, API, worker, vérification et suivi
    docs/ scripts/ tests/ Dockerfile compose.yml
  .github/workflows/semel-ai.yml       # tests dédiés, sans déploiement
```

La route historique `/draft` est intégrée au même ASGI, désactivée par défaut, réservée à un test hors proxy avec jeton local explicite. Elle ne permet pas l'envoi ou l'écriture de contacts. L'import pilote conserve la provenance, la langue comme indication, sélectionne les lignes `yes` ; la conversion produit uniquement des contacts en attente de vérification dans l'application. Les limites du moteur, dont 100 contacts par import, s'appliquent. Les campagnes habituelles utilisent les routes multi-entreprises /api/w, sessions/jetons scoped et l'approbation du texte exact. Le mode de transmission est simulate par défaut.

## Frontière avec communications-integration

Les messages transactionnels du site et les alertes des APK doivent continuer à emprunter leur flux propre. Ne pas exporter comptes, commandes, devis ni documents vers la prospection. Le pilote de communications documente un socket Unix/Postfix local et aucune soumission SMTP publique 587. Le moteur IA utilise des boîtes SMTP/IMAP TLS distinctes : **la compatibilité réelle nécessite un essai de préproduction et une décision d'architecture**, et le ticket de sortie SMTP/PTR et la réception IMAP restent à contrôler. Ne pas contourner la politique de relayage, ne pas activer l'envoi réel, ne pas modifier Postfix, Caddy, DNS, MX ni les scripts de production dans cette livraison. Le marketing Resend optionnel n'est pas requis par le moteur IA gratuit.

## Recette et intégration

Dans `services/semel_ai`, installer `requirements-dev.txt`, effectuer `python -m unittest -v` et `node --check app/static/app.js`. Le workflow dédié exécute ces tests, pas le déploiement. La validation de non-régression du monorepo complet exige une fusion contrôlée sur une base à jour, puis la CI du site, les migrations et les deux APK. Ne fusionner ni déployer cette branche ancienne sans ces contrôles. Toute intégration native dans l'admin SEMEL doit appliquer les procédures et permissions de `AGENT.md`. Aucune clé API ne doit parvenir au navigateur.

Déployer ultérieurement avec le projet Compose isolé, le port loopback 8087 après vérification, le volume SQLite privé et le mode simulation. La vraie recette nécessite une machine de préproduction, Ollama, les boîtes et DNS validés et un administrateur autorisé. Voir [Cahier des charges production](CAHIER_DES_CHARGES_PRODUCTION.md), [Exploitation](EXPLOITATION.md) et [Recette](RECETTE.md).
