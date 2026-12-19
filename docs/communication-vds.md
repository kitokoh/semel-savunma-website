# Semel Savunma — exploitation de la messagerie

## État après la PR 35

Consulter le [relevé de production](architecture/communications-production.md) pour le routage, les essais TLS, les notifications et les conditions de publication du MX. Les premiers relevés ci-dessous sont historiques.

La comparaison de la copie initiale daa5bae avec GitHub 53a5c92 donne cinq commits exclusifs au poste et trente exclusifs à GitHub. Une simulation de fusion sans toucher aux fichiers du poste signale quatre conflits dans drizzle/migrations/meta/_journal.json, drizzle/schema.ts, server/db.ts et server/routers.test.ts. Préserver ces travaux et réconcilier séparément les changements de sitemap, blog, sauvegardes et ukrainien. Ne pas déployer cette copie telle quelle. Les essais de la version 53a5c92 ont validé TypeScript, 267 tests et les six langues.

## Premier contrôle du 17 décembre 2026

La première version du correctif part de 23c450b. La branche communication-integration et le correctif actuel partent de 21fea80, dernière référence origin/main observée dans la copie d’origine. Au second relevé, main reste à a57203c avec neuf commits de retard et d’autres travaux en cours. Le contrôle direct de GitHub reste à refaire avant publication.
Le dossier initial est à a57203c, avec 12 modifications et 8 fichiers non suivis au premier relevé.
Le changement de sauvegarde 23c450b est déjà présent dans ses fichiers, y compris les trois nouveaux fichiers identiques.
Le changement e8ae448 manque dans CookieConsent, app_strings.dart, main.dart et widget_test.dart.
Conserver séparément les modifications du README, du serveur, du référencement et les fichiers de travail locaux. Éviter un pull direct sur cette copie.
Dans une copie propre, appliquer le patch sur 21fea80 avec git apply --check puis git apply. Vérifier les modifications concurrentes avant fusion. Ne jamais versionner .env.

Le site https://semelsavunma.com.tr redirige vers /tr. L’accueil et /tr/iletisim répondent. /api/health indique ok et 56 migrations sur 56, sans identifiant de commit. Le formulaire annonce que le courriel automatique est inactif. Le contact publié est info@semelsavunma.com. Ne pas présumer que cette boîte est hébergée sur le VDS. Valider la destination interne avant de transmettre des demandes.

## Suivi de production

Le contrôle suivant sur le VDS a identifié la version 23c450b, les deux APK et 57 migrations sur 57. Le lien /opt/semel/current a été réaligné sur cette version. Les deux branches de travail restent locales.

Le panneau Verinox a enregistré le A de mail vers 193.111.76.178, le SPF à la racine avec cette IPv4 et ~all, et DMARC en observation. Vérifier leur résolution publique. Verinox traite la demande 175865 pour le port 25 sortant et le PTR. Deux tentatives de connexion SMTP ont expiré. Aucun changement MX.

Le script scripts/semel-mail.sh est destiné exclusivement à un Postfix sortant dédié sur Ubuntu 24.04. Il reste à tester sur Linux. Examiner les paramètres existants, les services de réception, les éventuelles options de démarrage OpenDKIM et les autres usages de Postfix avant exécution. Il remplace la configuration OpenDKIM et impose TLS sortant à tout Postfix, ce qui peut différer des messages vers des serveurs sans TLS. Le chiffrement opportuniste renforcé par cette obligation ne vérifie pas l'identité du serveur destinataire. Privilégier le portail pour les documents confidentiels.

1. Depuis la racine du projet, lancer `sudo bash scripts/semel-mail.sh prepare` pour installer les dépendances et générer la paire. Publier uniquement le TXT affiché sous vds2026._domainkey. Garder la clé privée sur le serveur.
2. Après propagation et vérification du groupe hôte réservé au conteneur, créer le groupe dédié avec `sudo groupadd --system semel-mail` s’il est absent. Lire son numéro avec `getent group semel-mail` et adapter le GID de l'exemple `sudo SEMEL_OUTBOUND_ONLY=yes SEMEL_APP_GID=986 bash scripts/semel-mail.sh configure`. Cette étape sauvegarde les configurations, limite Postfix à la boucle locale et crée les unités ci-dessous. En cas d'erreur après sauvegarde, le script tente une restauration. Contrôler les deux services et la file.
3. Lancer `sudo bash scripts/semel-mail.sh check` et contrôler les TXT affichés. Ce contrôle local utilise NOOP. Il faut aussi tester le port 25 sortant et effectuer une recette de bout en bout vers une boîte autorisée avant activation.

## Contrôles effectués ensuite sur Ubuntu 24.04

Les réglages ont été appliqués par étapes sur le VDS. Ne pas rejouer configure sur ce serveur. Postfix écoute sur 127.0.0.1:25 et impose TLS en sortie. OpenDKIM écoute sur 127.0.0.1:8891. Les enregistrements A, SPF, DMARC et DKIM ont été lus depuis le VDS. Le test du sélecteur vds2026 indique « key OK » avec un avertissement sur l'absence de validation DNSSEC. Une signature RSA-SHA256 a été produite sur un message fictif hors ligne. Le test NOOP via le socket avec UID et GID 1000 et groupe supplémentaire 986 a renvoyé 250. La file était vide. La connexion au MX Gmail sur le port 25 a encore expiré. Le PTR public reste à confirmer auprès de Verinox.

Dans /opt/semel/.env, définir SEMEL_APP_GID=986 sur ce VDS avant de recréer app. Contrôler ce numéro avec getent group semel-mail sur chaque nouvel hôte. Garder VDS_MAIL_ENABLED=false tant que les boîtes, les rejets et la remise réelle ne sont pas validés. Le conteneur en production n'a pas été recréé.

## Déploiement proposé sur Linux avec systemd et Docker

1. Vérifier le service mail existant et les ports déjà utilisés, le nom de machine, le fournisseur des boîtes et les enregistrements MX. Ne pas écraser un serveur existant. Vérifier auprès de l’hébergeur que le TCP 25 sortant vers les MX est permis et que le PTR est modifiable. En cas de blocage, laisser VDS_MAIL_ENABLED=false. Aucun repli externe.
2. Prévoir Postfix pour la file durable et la livraison directe, et un seul signataire DKIM (OpenDKIM ou Rspamd). Pour un nouveau serveur sortant uniquement, limiter SMTP à la boucle locale, mynetworks aux adresses de boucle locale, relayhost vide, smtpd_relay_restrictions avec permit_mynetworks et reject_unauth_destination. Ne pas mettre le domaine des boîtes dans mydestination si leur réception est ailleurs. Activer TLS sortant et surveiller les erreurs. Pour des pièces sensibles, imposer TLS ou utiliser un portail authentifié. Vérifier que les messages soumis via smtpd sont signés.
3. Faire correspondre le A de mail.semelsavunma.com.tr, le PTR et le nom EHLO. N’activer IPv6 que si le PTR et l’authentification suivent. Fusionner les sources autorisées dans le SPF existant sans créer un second SPF. Publier la clé publique DKIM du sélecteur choisi et DMARC avec suivi des rapports avant durcissement. Ne jamais publier la clé privée. Séparer le domaine marketing news.semelsavunma.com.tr.
4. Créer ou valider contact@semelsavunma.com.tr pour les réponses et traiter les rejets de no-reply@semelsavunma.com.tr. Conserver les MX si la réception fonctionne. Pour héberger aussi les boîtes sur le VDS, prévoir réception SMTP et stockage local, Dovecot pour IMAP si nécessaire, certificats, sauvegardes et filtrage. Ne modifier les MX qu’après recette.
5. Le conteneur utilise curl SMTP sur socket Unix. Exemple de pont systemd vers Postfix local, à adapter après vérification du chemin de systemd-socket-proxyd et du groupe supplémentaire semel-mail (986 sur ce serveur, hors remappage Docker). Réserver le groupe aux seuls processus autorisés. Ne pas publier de port de relais Docker.

Fichier /etc/systemd/system/semel-mail.socket

    [Socket]
    ListenStream=/run/semel-mail/smtp.sock
    SocketMode=0660
    SocketGroup=semel-mail
    DirectoryMode=0755
    RemoveOnStop=yes

    [Install]
    WantedBy=sockets.target

Fichier /etc/systemd/system/semel-mail.service

    [Unit]
    After=postfix.service
    Requires=postfix.service

    [Service]
    ExecStart=/usr/lib/systemd/systemd-socket-proxyd 127.0.0.1:25
    DynamicUser=yes
    User=semel-proxy
    NoNewPrivileges=yes

Après validation, recharger systemd et activer semel-mail.socket avant de recréer app. Vérifier que le socket est visible dans app, que curl prend en charge SMTP et UnixSockets et que l’utilisateur node peut s’y connecter. Dans le CMS, fixer email.recipient à une boîte interne validée. Ce paramètre a priorité sur QUOTE_NOTIFY_EMAIL. Activer VDS_MAIL_ENABLED=true puis recréer app par le processus de release habituel. Un socket présent ne garantit pas la livraison.

## Recette et retour arrière

- Utiliser des comptes fictifs et des boîtes de test maîtrisées. Vérifier inscription, demande, retour, commande, changement de statut, photo et réponse avec et sans PDF. Le fichier joint fourni par un administrateur doit être un PDF de confiance de 2 Mo au maximum. Le contrôle du format ne remplace pas une analyse antivirus. Aucune génération de facture. Confirmer l'adresse et le document ensemble avant envoi.
- Comparer le Message-ID aux journaux de Postfix, examiner la file, les rejets, les en-têtes SPF/DKIM/DMARC et la réception finale, puis tester une réponse. Le succès de la remise SMTP indique une acceptation par le relais. En cas de délai dépassé, vérifier la file avant toute nouvelle tentative. Un échec avant remise au relais nécessite une reprise applicative manuelle.
- Le formulaire alerte le bureau. Aucun accusé automatique au demandeur anonyme. Une inscription locale déclenche une alerte générique au bureau si le relais est actif. Les notifications WhatsApp existantes constituent un canal externe séparé à désactiver si les données doivent rester internes.
- Le fil affiche 20 événements récents, actualisés chaque minute lorsque l’interface est active. Tester deux comptes clients et un administrateur. Les opérateurs sans rôle admin n’accèdent pas aux alertes administratives. Aucun push système en arrière-plan, ni état lu synchronisé. Pour une phase push, demander le consentement, gérer révocation et rotation des jetons et transmettre uniquement une alerte générique. Recharger les détails après authentification.
- Marketing facultatif. Configurer le domaine expéditeur chez Resend, un segment de contacts consentants et MARKETING_SEGMENT_ID. Enregistrer la clé via le panneau sécurisé ou RESEND_API_KEY sur le serveur. Le superadministrateur crée un brouillon avec lien de désinscription. Relire contenu, segment, quota et coût dans Resend avant diffusion. Aucune synchronisation automatique des clients ou abonnés.
- Pour arrêter les envois locaux, remettre VDS_MAIL_ENABLED=false et recréer app. Contrôler séparément les messages déjà acceptés par Postfix. Ne pas réactiver une ancienne version avec sa clé Resend transactionnelle active. Le correctif ne requiert aucune migration.

Références techniques

- https://support.google.com/mail/answer/81126?hl=fr
- https://resend.com/docs/api-reference/broadcasts/create-broadcast

## Résultats locaux

Sur la base 21fea80, les 22 suites Vitest passent, soit 266 tests. TypeScript passe sans erreur. Lors de la première analyse sur la base 23c450b, sur les deux fichiers Dart analysés, il reste 12 remarques de style dans main.dart. Aucun test sur téléphone, aucune remise SMTP réelle et aucun appel à Resend avec des données clients. Le déploiement, les DNS, les boîtes, la réception et les notifications en arrière-plan restent à valider ou à mettre en place.
