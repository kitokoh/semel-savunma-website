# Feuille de route

| Étape | Livrable | État |
|---|---|---|
| 1. Spécification | Cahier des charges, architecture et recette | Produit |
| 2. Socle | Authentification, espaces, rôles, UI, audit, base | Implémenté et tests locaux |
| 3. Campagnes | Contacts, import, vérification, brouillons, planification et validation | Implémenté |
| 4. IA | Interface Ollama/compatible, génération en lots, préférences et notes | Implémenté, appel réel à vérifier |
| 5. Recherche | Connecteur SearXNG organisationnel | Implémenté, instance à installer/tester |
| 6. Messagerie | SMTP/IMAP, exclusion, relance, simulation, incident | Implémenté, fournisseurs à tester |
| 7. Intégrations | Clés API, guide d'intégration | Implémenté ; onglets natifs/SSO à construire |
| 8. Préproduction | Docker, audit système, sauvegarde, domaine/proxy, SMTP de test | À réaliser sur Verinox |
| 9. Durcissement | MFA, comptes, rétention partielle, migrations, suivi rebonds | Implémenté en v0.3 ; audit, rotation et tests de charge à réaliser |
| 10. Évolution IA | Métriques par campagne, revue humaine, mémoire priorisée | Implémenté en v0.3 ; stratégie itérative |

## Apprentissage progressif (mois 1 à 3)

**Mois 1 :** constituer des exemples validés et annoter les brouillons refusés/retravaillés. Collecter indicateurs cohérents : approbations, messages SMTP acceptés, réponses pertinentes, exclusions. Ne pas déduire une réception ou lecture de la seule confirmation SMTP.

**Mois 2 :** analyser des cohortes de campagnes homogènes, éviter la surinterprétation de petits échantillons. Mettre à jour les consignes de chaque espace selon les retours humains. Ajouter si nécessaire une recherche locale sur exemples et consignes par produit, avec provenance et rétention.

**Mois 3 :** proposer automatiquement des séquences et des créneaux à valider, comparer les résultats par segment, introduire une file de tâches durable et des surveillances d'incidents renforcées. Maintenir une suspension manuelle et une approbation des envois. L'autonomie doit réduire la préparation répétitive sans augmenter le volume non sollicité ni contourner les exclusions.

Le plateau de qualité dépend du modèle, de la qualité des contacts et des retours. Aucun délai de 1–3 mois ne garantit une autonomie parfaite. Ne réentraîner un modèle que si données autorisées, volume, matériel et bénéfices sont établis.

## Checkpoint v0.2.0

- Recherche persistante, plans récurrents et conversion manuelle en contact non vérifié : réalisé.
- Brouillons de relance automatiques en option, après synchronisation IMAP et contrôles : réalisé.
- Migration SQLite v0.1 → v0.2, récupération des générations et envois incertains, verrou exclusif du worker : réalisé.
- Gestion de compte, révocation de sessions et validations, état du worker : réalisé.
- Vérificateur préflight et script d'installation en simulation : réalisés.
- Tests locaux des protocoles HTTP, SMTP/TLS et IMAP/TLS : réussis sur serveurs fictifs.
- Encore à réaliser : test visuel en navigateur, installation Docker réelle, vérification de l'instance Ollama et SearXNG, boîte dédiée de test et domaine de Verinox, audit de sécurité, rétention, MFA, rebonds/DSN et intégrations natives.

## Checkpoint v0.3.0

- Validation par lot, destinataire exact et transaction tout-ou-rien : réalisé.
- Refus SMTP, DSN corrélés, suspensions et exclusions : réalisé pour les formats pris en charge.
- Tableau de bord, qualification humaine des réponses, mémoire par campagne : réalisé.
- MFA facultative et récupération, réduction partielle des données anciennes : réalisé.
- Exemple Python d'intégration serveur et migration v2 → v3 : réalisés.
- Restent avant exploitation : déploiement isolé, recette visuelle, modèles et connecteurs réels, contrôle de charge, revue de sécurité et conformité selon les pays et les contacts. Les intégrations d'administration de CML/Leopardo dépendent de leur code ; le portail central et l'API sont disponibles.

## Checkpoint v0.4.0

Durcissement de l'autorisation et expiration des clés, pause par espace et révocation de validations, empreinte IMAP, contrôle des boîtes, plafonds de ressources, mémoire dédupliquée et sauvegarde vérifiée. Cahier des charges de production et procédures d'exploitation consolidés. Aucun accès au monorepo réel ou à Verinox : tests d'environnement et intégrations spécifiques à réaliser avec l'agent DevOps, sans réécrire le code des sites.
