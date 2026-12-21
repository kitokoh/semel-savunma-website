# Architecture fonctionnelle SEMEL Savunma

## Schéma d’ensemble

```mermaid
flowchart LR
  subgraph Users["Utilisateurs"]
    V[Visiteur]
    C[Client web / mobile]
    A[Admin web]
    O[Opérateur stock]
  end
  subgraph Apps["Applications"]
    Web["Vitrine + portail client + admin<br/>React · Vite"]
    Stock["App Flutter Stock"]
    MobileClient["App Flutter Client"]
  end
  subgraph Backend["Backend SEMEL"]
    API["Hono · tRPC · Zod"]
    Auth["Session · RBAC"]
    DB[("PostgreSQL · Drizzle")]
    Media["Médias et pièces jointes"]
    Mail["E-mail transactionnel"]
    Notify["FCM · WhatsApp Cloud API"]
  end
  V --> Web
  C --> Web
  A --> Web
  O --> Stock
  C --> MobileClient
  Web --> API
  Stock --> API
  MobileClient --> API
  API --> Auth
  API --> DB
  API --> Media
  API --> Mail
  API --> Notify
```

## Responsabilités

- **Vitrine** : catalogue sans prix public, pages institutionnelles et légales, formulaires de devis, consentement cookies, référencement multilingue.
- **Portail client** : profil, commandes, devis/demandes, suivi, pièces jointes et notifications selon les préférences.
- **Administration** : contenu et médias, références, prix internes datés, devis, commandes, utilisateurs/rôles, intégrations, historique et analytics.
- **App stock** : inventaire, emplacements, mouvements, identification par codes de référence/barres et consultation des fiches produit.
- **App client** : catalogue, fiche/zoom, commande, historique et statut. Les prix suivent le processus de devis, pas une boutique grand public.
- **API** : seule frontière d’accès aux données ; les contrôles de rôles doivent être exécutés côté serveur, pas seulement dans les menus.
- **PostgreSQL** : source de vérité. Migrations pour la structure ; les contenus gérés depuis l’admin sont des données métier, jamais des seeds réécrits à chaque release.

## Déploiement

```mermaid
flowchart LR
  Merge["Merge main"] --> CI["CI : contrôles + tests + APK si nécessaire"]
  CI --> Release["Release/tag GitHub"]
  Release --> Choice{"Déploiement demandé ?"}
  Choice -- "non" --> Wait["Production inchangée"]
  Choice -- "oui, sur tag" --> Mobile{"Nouvel APK requis ?"}
  Mobile -- "oui" --> Sign["Vérifier les deux signatures et les versions"]
  Sign --> Enabled{"Diffusion autorisée ?"}
  Enabled -- "non" --> Wait
  Enabled -- "oui" --> Backup["Sauvegarde PostgreSQL"]
  Mobile -- "non" --> Reuse["Contrôler la paire déjà en service"]
  Reuse --> Backup
  Backup --> Migrate["Migrations versionnées"]
  Migrate --> Rollout["Rollout Docker + health check"]
  Rollout --> Verify["Contrôles API, pages, rôles et APK"]
```

Le domaine actif de référence reste `semelsavunma.com.tr` jusqu’à l’achèvement du transfert de `.com`. Le `.com` ne doit pas être présenté comme opérationnel avant contrôle DNS/TLS et HTTP après transfert.

### Contrôle des versions Android

Stock et Client comparent la version installée aux métadonnées de leur application. Les fichiers de version sont distincts des APK. Les liens de téléchargement exigent toujours une session et le rôle prévu. Avant la première transition de signature, chaque opérateur doit synchroniser ses mouvements sur chaque appareil. Voir [les règles de diffusion](docs/architecture/android-ci-reuse.md) et le [rapport de vérification](RAPPORT_TESTS.md).

## Limites à respecter

- Aucun reset de base en production ; pas de seeding qui remplace les textes modifiés dans l’admin.
- Les pièces jointes et images doivent conserver les règles d’accès actuelles ; une URL publique ne doit jamais porter de document confidentiel.
- Les secrets restent dans les secrets GitHub ou `/opt/semel/.env`, pas dans le dépôt, les APK ou les journaux.
- La messagerie transactionnelle est distincte du moteur de prospection `services/semel_ai`.
- Une compilation APK dans GitHub ne signifie pas publication ou disponibilité dans le portail.
