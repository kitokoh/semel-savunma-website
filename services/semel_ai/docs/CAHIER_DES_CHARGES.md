# Cahier des charges — AI Outreach Engine

## 1. Objectifs

Créer une plateforme mutualisée, en ligne, capable d'assister la recherche de prospects professionnels, la préparation de campagnes personnalisées, leur validation, leur planification et leur suivi. Réduire au minimum le coût récurrent : payer l'infrastructure, utiliser un modèle local et ne recourir aux API externes que de façon facultative et explicite.

Le système est utilisable directement ou depuis les administrations des produits (CML, Leopardo, etc.) par lien ou API intégrée. Chaque produit constitue un espace de travail séparé.

## 2. Utilisateurs et autorisations

| Rôle | Accès |
|---|---|
| Administrateur global | Crée les espaces et comptes, attribue les rôles, toutes opérations |
| Responsable | Configure identité, vérifie contacts, valide ou annule les messages, gère exclusions et intégrations |
| Rédacteur | Importe et prépare contacts, campagnes et messages, consulte les données de son espace |
| Lecteur | Consultation de l'espace |
| Application intégrée | Clé API limitée à un espace ; lecture et préparation ; pas de validation d'envoi |

## 3. Parcours métier

1. Créer un espace et renseigner produit, expéditeur, signature, langue et style.
2. Importer des contacts ou rechercher des organisations via un moteur configuré, ponctuellement ou de façon récurrente. Vérifier chaque adresse et sa source, documenter la justification de contact.
3. Créer une campagne : nom, objectif, public cible.
4. Rédiger manuellement ou générer des brouillons avec Ollama, un à un ou en petits lots.
5. Lire, modifier et valider le message exact, avec signature, destinataire et date.
6. Le worker planifie puis simule, ou transmet via SMTP si autorisé. L'acceptation SMTP n'est pas une preuve de livraison ni de lecture.
7. Le worker vérifie la boîte IMAP avant envoi réel. Les réponses corrélées sont enregistrées. Toute demande STOP reconnue exclut immédiatement le contact et annule les messages non traités.
8. Une relance maximum peut être proposée automatiquement sur option du responsable, après sept jours, si aucune réponse ni exclusion. La relance exige sa propre validation.
9. Le responsable évalue les brouillons et envois ; les consignes et notes sont injectées dans les futures générations.
10. Le responsable peut suspendre une campagne ou annuler les messages planifiés. Un envoi déjà en cours ne peut pas être rappelé.

## 4. Exigences non fonctionnelles

- Hébergement Ubuntu, Docker Compose, HTTPS, chiffrement SMTP/IMAP ; pas de secrets dans Git.
- Base durable, sauvegardes régulières, séparation par espace contrôlée côté API.
- Aucun paiement obligatoire au modèle si Ollama fonctionne en local ; aucun forfait d'API externe garanti.
- Pas de collecte de données privées, d'adresses supposées, de falsification ou contournement des exclusions.
- Opérateur responsable de vérifier la légitimité des contacts, les obligations locales, les conditions des fournisseurs et la durée de conservation. Cette version n'établit pas la conformité juridique d'une campagne.
- Aucune diffusion réelle sans paramétrage explicite et approbation humaine.
- Un worker, faible concurrence et charges maîtrisées. Cadence maximale de 25 messages par espace sur 24 h, réglée à 15 par défaut, espacement d'une minute minimum et une sollicitation par contact sur sept jours.
- Pas de suivi invisible par pixel dans cette version. Les résultats sont fondés sur l'état SMTP et les réponses reçues.

## 5. Critères de recette prioritaires

- Un lecteur ne peut pas modifier ; une clé API ne peut pas approuver ; un espace ne peut pas accéder à l'autre.
- Un contact non vérifié/exclu ne peut recevoir de brouillon planifié.
- Une modification du contenu ou de l'identité d'envoi invalide l'aperçu.
- Le mode simulation ne déclenche jamais SMTP, y compris après bascule ultérieure en mode réel.
- Une campagne suspendue ne transmet pas ses messages planifiés ; toute reprise reste soumise aux protections.
- Une réponse corrélée bloque les relances ; STOP annule la file du contact.
- Un incident d'envoi incertain ne déclenche aucun réessai automatique.
- Les résultats de recherche ne deviennent jamais automatiquement des contacts vérifiés.
- Les évaluations sont isolées par espace ; le modèle n'a pas accès à ses propres outils d'envoi.
- Aucune connexion réelle à Verinox ou à un fournisseur sans tests d'environnement.

## 6. Périmètre à renforcer après cette version

- SSO, intégrations natives et connexion des administrations CML/Leopardo.
- Recherche enrichie par des sources autorisées/partenaires, détection plus fiable des coordonnées publiques d'organisation et vérification.
- Génération et suivi d'incidents robustes, contrôle de suppression global selon la relation entre marques.
- Gestion de rétention et droits sur les données, MFA, audit et durcissement des comptes. La v0.3 ajoute TOTP, codes de récupération, rétention partielle, statistiques et suivi des refus/notifications structurées. Restent l’audit externe, les procédures complètes de droits sur les données et l’intégration propre à chaque site.
- PostgreSQL et migrations versionnées si le volume ou la concurrence augmentent ; files de tâches plus résilientes.
- Apprentissage par évaluations et métriques à long terme, validé par revue humaine. L'autonomie opérationnelle ne signifie pas un envoi illimité sans contrôle.

## 7. Version de production

Le cahier des charges de production, avec critères d'acceptation et responsabilités d'exploitation, est [CAHIER_DES_CHARGES_PRODUCTION.md](CAHIER_DES_CHARGES_PRODUCTION.md). La v0.4 durcit les clés, le contrôle des transmissions, le suivi des boîtes et la sauvegarde. Les parties qui dépendent du vrai environnement SEMEL/Verinox restent des étapes de recette, pas des faits observés.
