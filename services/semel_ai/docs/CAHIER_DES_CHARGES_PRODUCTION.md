# AI Outreach Engine — Cahier des charges de production v1.0

**Version évaluée : v0.4.0 ; 16 décembre 2026.** Document de référence proposé pour la recette et la mise en service. Les exigences et seuils ci-dessous sont des objectifs de validation, pas des mesures déjà obtenues. Aucun changement de Verinox ou du monorepo réel n'a été effectué.

## 1. Finalité et périmètre

Plateforme web mutualisée de préparation et de suivi des campagnes professionnelles pour CML, Leopardo et les autres produits de SEMEL. L'objectif est de payer principalement l'infrastructure, en utilisant Ollama et un modèle local compatible (Qwen au départ, modèle remplaçable). La recherche organisationnelle SearXNG est facultative ; aucune gratuité, disponibilité des offres cloud ou requête externe n'est présumée. L'interface centrale et l'API fonctionnent indépendamment des sites existants.

**Inclus en v0.4** : espaces séparés, rôles, import de contacts sourcés, recherche d'organisations manuelle/recurrente, brouillons personnalisés, vérification humaine des contacts, validation et planification, SMTP/IMAP TLS, réponses et avis de livraison structurés, exclusions, une proposition de relance après sept jours, statistiques, mémoire des évaluations et consignes, clés d'intégration, MFA, audit et sauvegarde.

**Non inclus sans intégration spécifique** : SSO partagé, accès natifs dans chaque administration, récupération automatique de coordonnées personnelles, garanties de délivrabilité, auto-envoi sans approbation, apprentissage des poids du modèle, plateforme de délivrabilité à grand volume. Les modules natifs CML/Leopardo seront conçus sur leur API réelle.

## 2. Utilisateurs et responsabilités

| Rôle | Responsabilités |
|---|---|
| Administrateur global | Comptes et espaces ; accès global privilégié à protéger par MFA ; supervision, configuration serveur via DevOps |
| Responsable de produit | Identité, signature, justification des contacts, revue de chaque message, suspension, exclusion, métriques, correction des brouillons |
| Rédacteur | Recherche, préparation et édition des brouillons ; pas de validation ni d'envoi |
| Lecteur | Consultation de son espace |
| Application cliente | Clé temporaire read (consultation) ou prepare (préparation) ; accès limité à un espace, jamais approbation |
| DevOps | Monorepo, déploiement isolé, secrets, sauvegarde chiffrée, restauration, capacité et sécurisation |
| Responsable projet | Validation des règles locales de prospection selon destinataires et pays, décision de lancement et acceptation finale |

## 3. Exigences fonctionnelles traçables
| ID | Exigence | Acceptation |
|---|---|---|
| F01 | Multi-produit | CML/Leopardo ont données et comptes séparés ; requête croisée refusée |
| F02 | Contacts | Import CSV borné ; source et justification obligatoires avant approbation ; aucune adresse inventée |
| F03 | Recherche | Résultats d'organisations sourcés, dédoublonnés, plans bornés ; conversion humaine uniquement |
| F04 | Génération | Manuelle ou IA locale ; résultat objet/corps en texte brut ; erreurs signalées ; aucune action d'envoi déclenchée par le modèle |
| F05 | Planification | Date avec fuseau, exacte copie/destinataire/signature, responsable humain ; lots ≤10 et transaction atomique |
| F06 | Contrôles | Simulation par défaut, boîte explicitement autorisée et identité concordante ; suspension par campagne/espace ; revalidation après changement d'identité |
| F07 | Transmission | SMTP TLS, une tentative espacée de ≥60 s par espace, 15/24 h par défaut, plafond 25 ; ≥7 jours par contact ; pas de réessai ambigu |
| F08 | Réponses/exclusions | IMAP TLS, synchronisation complète avant envoi, STOP connu exclu, réponse corrélée bloque la relance, DSN corrélé traité et incidents manuels |
| F09 | Relance | Une seule proposition automatique optionnelle, délai ≥7 jours après acceptation, sans réponse/exclusion/retard ; nouvelle validation humaine |
| F10 | Apprentissage | Dernière évaluation par message, priorité même campagne, 10 notes maximum ; historique conservé ; évaluation régulière sans réentraînement autonome |
| F11 | Indicateurs | Tentatives, acceptations SMTP, retards/refus/rebonds, réponses qualifiées, exclusions, simulations à part ; aucune lecture déduite |
| F12 | Intégration | API côté serveur du produit, HTTPS, clés limitées, expirables et révocables ; lien vers portail, aucun secret côté navigateur |
| F13 | Exploitation | Schéma SQLite migrable, sauvegarde privée vérifiée, état worker, MFA, journal et procédure de suspension/restauration testés |

## 4. Exigences non fonctionnelles et objectifs de recette

- **Sécurité** : HTTPS externe, TLS SMTP/IMAP, séparation accès, MFA pour tous les responsables/administrateurs avant usage réel, cookies sécurisés, secrets confinés, clés d'intégration à durée bornée, revue indépendante avant exposition. Le paramétrage fournisseur et le proxy doivent être inspectés.
- **Fiabilité** : aucun envoi sans autorisation explicite, exclusion inviolable par l'IA, pas de renvoi automatique à la suite d'une perte de connexion. Les courriels déjà en cours ne peuvent pas être rappelés.
- **Capacité initiale** : hypothèse de pilote ≤5 espaces, ≤10 utilisateurs actifs, ≤500 contacts consultables par espace, ≤100 tâches IA en attente par espace. Ce ne sont pas des garanties de charge ; au-delà vérifier pagination, stockage et concurrence avant extension.
- **Critères de performance proposés** : p95 des lectures API simples ≤1 s pour 5 sessions simultanées sur préproduction (sans appel modèle/moteur), génération d'un brouillon ≤120 s dans 95 % d'un échantillon local de 30 cas ; si non atteint, réduire modèle/contexte, déplacer l'IA ou augmenter les ressources. Ne pas mélanger temps IA et latence web. Sur CPU, benchmark préalable obligatoire.
- **Exploitation proposée** : journal d'incidents consulté quotidiennement ; RPO cible 24 h et RTO cible 4 h, à valider par exercice de restauration. Aucune garantie de disponibilité 24/7 sans mesure réelle et redondance.
- **Données** : minimisation des notes et extraits ; politique de conservation approuvée par le responsable, procédure de droits et suppression adaptée au cadre applicable. La commande de rétention est partielle, pas un effacement intégral. Pas de suivi par pixel.
- **Coût** : aucune API IA payante activée par défaut ; facturation ou quotas d'un fournisseur externe soumis à opt-in. Coût matériel/hébergement mesuré sur le VDS, licences et conditions des services vérifiées avant production.

## 5. Architecture et intégration SEMEL

Monorepo parent unique : dossier canonique existant `services/semel_ai/`, GitHub Actions optionnel au niveau parent. Pas d'écrasement de site, pas de déclenchement implicite de déploiement SEMEL. Service web et worker isolés par projet Docker, base et volume propres ; reverse proxy HTTPS sur port loopback dédié, à vérifier disponible. Ollama/SearXNG non publiés ; services optionnels sur réseau privé. SQLite pour le pilote avec un worker exclusif, migration PostgreSQL seulement après preuve du besoin.

Pour chaque produit, configurer une identité et une boîte de messagerie distincte, un workspace et des droits dédiés. L'API n'autorise pas de dispatch via clé. Le lien vers le portail n'exige pas SSO ; un SSO natif nécessite une revue de l'authentification des sites SEMEL et une décision d'architecture distincte.

## 6. Processus de recette et lancement

| Étape | Livrable / décision de sortie |
|---|---|
| A | Validation des tests locaux, migrations, rapport d'audit ; aucun secret |
| B | Inventaire Ubuntu, ressources libres, sauvegarde de l'environnement existant, choix proxy/port sans écrasement |
| C | Installation isolée en simulation ; tests UI, MFA, droits, séparation, API et pauses ; test de récupération |
| D | Modèle local et recherche réellement testés ; évaluation 30 cas fictifs/validés ; ressources et temps mesurés |
| E | Test SMTP/IMAP TLS dédié, destinataires contrôlés et autorisés, STOP, incidents et DSN du fournisseur ; revue conformité et sécurité |
| F | Autorisation explicite du responsable ; lancement progressif d'un seul espace et surveillance des alertes |
| G | Bilan 30, 60, 90 jours ; aucune augmentation automatique des droits ou des volumes |

**Go/no-go :** aucun échec sur les critères critiques F01, F02, F05–F08, F12–F13 ; contrôle des accès, récupération testée, absence de conflit avec les sites et messagerie existants, revue du responsable. Tout échec impose retour en simulation, correction ou report du lancement.

## 7. Maintenance et amélioration

Voir EXPLOITATION.md et QUALITE_IA.md. L'autonomie attendue est celle de la recherche, de la rédaction et du suivi ; elle ne supprime pas la responsabilité humaine. La stratégie d'évaluation ne garantit pas une hausse du taux de réponse ; un échantillon insuffisant interdit de tirer des conclusions fortes.

### Approbation du cahier des charges

Document complet pour la recette de cette version ; objectifs chiffrés, capacité réelle, domaine, fournisseurs et procédures propres à SEMEL restent à confirmer lors de la préproduction. Les exigences spécifiques aux sites ne doivent pas être inventées faute de leur code.
