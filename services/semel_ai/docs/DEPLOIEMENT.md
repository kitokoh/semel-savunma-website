# Déploiement — Verinox / Ubuntu

## 1. Inventaire non destructif

Avant d'installer quoi que ce soit sur le VDS qui héberge déjà tes sites et ta messagerie, relève :

```bash
lsb_release -a
nproc
free -h
df -h
sudo ss -lntup
docker --version
docker compose version
```

Identifier le proxy/panneau de gestion existant, les services web et mail, les sauvegardes et la RAM réellement libre. Ne pas remplacer le système ni le service de messagerie existant. Ne pas déplacer les ports existants.

## 2. Ressources et coûts

Estimations de planification, à mesurer (pas une garantie de capacité). Le serveur actuel 2 vCPU / 4 Go / 40 Go peut convenir au socle sans IA, si une marge existe en plus des sites. Tester en simulation avec l'IA ailleurs. Un modèle local de petite taille consomme plusieurs Go selon sa quantification, ses contextes et le parallélisme. Pour web + mail + IA sur un VDS, viser une capacité initiale de 8 vCPU et 16–32 Go de RAM avec disque 100–160 Go, à affiner après mesures. Sur un CPU sans GPU, la génération peut être lente.

Ollama autonome ne requiert pas de facturation par requête; le coût demeure énergie/infrastructure, stockage, trafic et éventuellement domaine. SearXNG est facultatif ; un moteur de recherche amont peut imposer des limites. Les offres cloud gratuites peuvent changer et ne garantissent ni capacité ni disponibilité. Aucun service cloud gratuit, Oracle ou API publique, n'est une dépendance du projet.

## 3. Installer

Prérequis : Ubuntu maintenu, Docker Engine et Compose installés selon les instructions du fournisseur, utilisateur administrateur contrôlé. Copie le dépôt privé sur le serveur, puis suis le README. Le port web reste lié à 127.0.0.1:8087 ; choisis un sous-domaine, par exemple outreach.ton-domaine.tld, et connecte le proxy existant au port interne en HTTPS. Ne publie pas le port 11434 d'Ollama.

Configure `SECURE_COOKIE=1` pour HTTPS. Pour un test strictement local via tunnel, tu peux temporairement définir 0. Rétablir 1 avant exposition. Le proxy doit limiter la taille des requêtes, la fréquence de connexion et les délais. Le processus web est à une instance, le worker également.

## 4. IA et recherche

- Même hôte : activer le profil local-ai, télécharger le modèle, tester un brouillon. Sur CPU, monitorer RAM, swap et temps de réponse.
- Autre hôte : Ollama sur une machine séparée accessible au réseau privé. Configurer OLLAMA_URL. Ne pas ouvrir Ollama sans contrôle d'accès ; si authentification avancée nécessaire, compléter le connecteur avant production.
- Option SearXNG : installer une instance administrée séparément et autoriser le format JSON sur /search, puis définir SEARXNG_URL sur le réseau privé. Vérifier la configuration et les conditions d'usage des moteurs sources. La v0.2 fournit un profil Compose local-search facultatif ; voir PREPRODUCTION_V02.md. L'import CSV et la rédaction manuelle fonctionnent sans IA ni moteur.
- API externe optionnelle : AI_PROVIDER=compatible, AI_COMPATIBLE_URL, AI_COMPATIBLE_MODEL, AI_COMPATIBLE_KEY. Aucun fournisseur ni crédit gratuit présumé. Ne pas activer sans validation de la confidentialité, des conditions, de la facturation et du modèle.

## 5. Boîtes de messagerie

D'abord créer une **boîte dédiée de test**. Vérifier dans le panneau Verinox ses ports SMTP et IMAP, son certificat, son domaine, les paramètres d'identité d'envoi et les restrictions de débit. Contrôler SPF, DKIM, DMARC, rDNS selon l'environnement et les paramètres du fournisseur, sans modifier à l'aveugle les enregistrements existants.

Créer un fichier `mailboxes.json` sur le serveur, hors versionnement, avec les IDs numériques réels des workspaces (visibles dans API /me ou interface). Exemple fictif :

```json
{
  "1": {
    "email": "test@ton-domaine.example",
    "smtp_host": "mail.ton-domaine.example",
    "smtp_port": 465,
    "smtp_security": "ssl",
    "smtp_user": "test@ton-domaine.example",
    "smtp_password": "<secret>",
    "imap_host": "mail.ton-domaine.example",
    "imap_port": 993,
    "imap_user": "test@ton-domaine.example",
    "imap_password": "<secret>",
    "live_enabled": false
  }
}
```

Pour SMTP STARTTLS, utiliser smtp_security=starttls et le port de soumission annoncé (souvent 587); IMAP SSL obligatoire. L'adresse email doit correspondre exactement à l'identité de l'espace. Les secrets doivent être protégés par permissions locales (fichier lisible uniquement par UID 10001 et l'administrateur, par exemple propriétaire 10001, mode 0400). Définir MAILBOX_CONFIG_SOURCE=./mailboxes.json dans .env, redémarrer web et worker. Ne pas saisir les identifiants dans Git ou dans les conversations.

## 6. Passage en réel (après validation explicite)

1. Effectuer les tests de recette dans une base neuve, garder le mode simulate.
2. Utiliser des destinataires de test contrôlés et autorisés. Faire l'examen de sécurité et délivrabilité. Vérifier l'accès HTTPS, les identifiants, la séparation entre espaces.
3. Définir SEND_MODE=live dans .env ET live_enabled=true pour une boîte dédiée seulement. Recréer les conteneurs pour propager l'environnement. Les anciennes approbations en simulation ne déclenchent jamais d'envoi.
4. Repartir d'un brouillon valide (réinitialiser un message simulé si nécessaire), valider après lecture du contenu exact. Tester un seul destinataire et répondre STOP pour vérifier réception et exclusion.
5. Vérifier que le worker ne traite que les messages approuvés. Vérifier les listes d'exclusion. En cas de doute, remettre SEND_MODE=simulate, arrêter le worker, suspendre la campagne.
6. Pour état uncertain/sending, stopper le worker, consulter journaux SMTP/boîte d'envoi, puis résoudre manuellement via interface. Aucun renvoi automatique. Redémarrer ensuite.

IMAP : la première lecture et chaque changement d’UIDVALIDITY traitent la totalité des UID par lots de 100 ; aucun envoi réel tant que la synchronisation est incomplète. Le système associe les réponses selon références de message et identité exacte de l'expéditeur. Vérifier manuellement la boîte, notamment refus non détectés sans référence, adresses alternatives, absence de réponse, transferts, rebonds et messages tronqués. Si IMAP indisponible, aucun envoi live n'est tenté. La v0.3 traite les refus SMTP explicites et les rapports DSN structurés corrélés. Les notifications non structurées ou non corrélées nécessitent une revue manuelle ; les formats des fournisseurs doivent être testés.

## 7. Sauvegarde et surveillance

```bash
docker compose logs --tail=100 web worker
docker stats --no-stream
docker compose exec web python scripts/backup.py /data/backup-YYYY-MM-DD.db
docker compose cp web:/data/backup-YYYY-MM-DD.db ./backup-YYYY-MM-DD.db
```

Le script utilise l'API de sauvegarde SQLite et un contrôle d'intégrité. Conserver la sauvegarde chiffrée en dehors du VDS avec un accès limité; protéger également la configuration des secrets. Tester la restauration sur une instance séparée, jamais directement sur le volume de production. En restauration, arrêter web/worker, restaurer le fichier avec droits 10001, vérifier les files et incidents avant démarrage; mode simulate obligatoire au redémarrage de l'instance restaurée. Ne pas inclure la base ou les sauvegardes dans Git.

## 8. Mise à niveau et MFA

Pour la migration v0.2 → v0.3, sauvegarde, configuration MFA et rétention partielle, suivre [PREPRODUCTION_V03.md](PREPRODUCTION_V03.md). Toujours tester la migration sur une copie isolée avant le déploiement.

## 9. Version v0.4

Voir [EXPLOITATION.md](EXPLOITATION.md) pour migration v3 → v4, rotation des clés, sauvegarde et restauration, suspension et diagnostic. Les anciens curseurs IMAP sont réinitialisés pour une synchronisation complète et une boîte unique est requise par espace live. Les clés historiques sans expiration restent compatibles mais doivent être remplacées. En cas de changement d'identité d'expédition ou de signature les approbations planifiées sont révoquées.
