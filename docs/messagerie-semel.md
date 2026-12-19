# Messagerie Semel

Dans Administration → Messagerie, sélectionner info ou contact sur semelsavunma.com.tr. Le troisième choix, Resend, consulte le compte associé à la clé existante. Les modèles d’e-mails restent accessibles dans la rubrique E-mails.

## Sources et historique

Le VDS utilise Postfix et Dovecot directement sur Ubuntu. Le MX de semelsavunma.com.tr pointe vers mail.semelsavunma.com.tr. Le domaine semelsavunma.com a un autre MX. Ne pas modifier les DNS pour activer ce module.

- Le connecteur consulte les Maildir de /var/vmail/semel/info et /var/vmail/semel/contact en lecture seule. Il inclut les sous-dossiers, dont Rejets. La lecture ne marque pas les messages comme lus.
- Les messages envoyés comprennent les dossiers Sent reconnus, les copies des envois du module et les traces SMTP sortantes attribuables aux deux adresses dans mail.log et mail.log.1. Une trace seule ne restitue ni l’objet ni le corps. Les copies du module sont dans le volume Docker mail_sent, à inclure dans les sauvegardes en plus de PostgreSQL.
- Les statuts queued, deferred, bounced, sent et unknown correspondent respectivement à une mise en file, un report, un rejet, une acceptation par le serveur suivant et un résultat incertain. Un statut sent ne prouve pas la lecture. En cas de doute, vérifier la file et les journaux avant de rédiger un nouvel envoi.
- Après rotation des fichiers de journaux, recréer le service mailbox pour rattacher les nouveaux fichiers. Les montages de fichiers Docker suivent l’ancien fichier après renommage. Les journaux compressés ne sont pas importés.
- La vue affiche le texte et convertit les messages HTML en texte. Elle ne télécharge pas les pièces jointes. Le connecteur lit au maximum les 12 premiers Mo de chaque courrier et limite le corps rendu à 500 000 caractères.
- Resend nécessite une clé autorisant la lecture du compte. Utiliser un compte dédié à Semel. Son historique dépend de la rétention du fournisseur.

## Déploiement et contrôle

Le déploiement habituel lance le service mailbox sans réseau, avec un socket Unix privé partagé avec l’application. Le connecteur utilise /run/semel-mail/smtp.sock et abandonne les privilèges root avant de traiter les requêtes. Vérifier que le service semel-mail.socket est actif et que les fichiers de journaux et dossiers ci-dessus sont disponibles avant déploiement.

Depuis le répertoire de la version active sur le VDS, vérifier le connecteur sans envoi ni affichage des contenus.

```bash
dc() { docker compose --project-name semel --env-file /opt/semel/.env -f docker-compose.production.yml "$@"; }
dc ps mailbox
dc exec -T app node --input-type=module <<'JS'
import http from "node:http";
for (const account of ["info", "contact"]) {
  for (const folder of ["inbox", "sent"]) {
    const payload = JSON.stringify({account,folder,action:"list"});
    const req = http.request({socketPath:process.env.SEMEL_MAIL_BRIDGE,method:"POST",
      headers:{"Content-Length":Buffer.byteLength(payload)}}, res => {
      let body = "";
      res.on("data", chunk => body += chunk);
      res.on("end", () => {
        if (res.statusCode !== 200) process.exitCode = 1;
        console.log(account, folder, res.statusCode, res.statusCode === 200 ? JSON.parse(body).data.length : "-");
      });
    });
    req.end(payload);
  }
}
JS
```

Pour rattacher les journaux après rotation, exécuter `dc up -d --no-deps --force-recreate mailbox` avec la même fonction dc. Si mail.log.1 est absent, définir au préalable `export SEMEL_PREVIOUS_MAIL_LOG=/dev/null`.

## Suggestions

Dans Intégrations, choisir Chrome ou OpenRouter et lancer le test intégré avec l’exemple fictif. Chrome propose un traitement local en français ou anglais sur les appareils compatibles. Un téléchargement du modèle peut être nécessaire. Sélectionner la langue du message avant de générer la réponse. Aucun basculement automatique d’un fournisseur vers un autre.

Pour OpenRouter, utiliser le lien de création de clé dans Intégrations et conserver un plafond nul pour les modèles gratuits. La clé de démonstration du 19 décembre 2026 était temporaire. Ne jamais envoyer la clé par messagerie.

Seul le superadministrateur peut enregistrer ou supprimer la clé OpenRouter dans Intégrations. Le modèle est limité à openrouter/free. Les quotas et la disponibilité dépendent du fournisseur. Dans Répondre, retirer les données sensibles de l’extrait avant de demander une suggestion. L’extrait passe par OpenRouter et un fournisseur de modèle. Insérer la proposition dans le brouillon, relire le texte et le destinataire puis cliquer sur Envoyer. Les brouillons restent en mémoire dans la page.

## Accès indépendant

Dans un client IMAP, ajouter séparément info@semelsavunma.com.tr et contact@semelsavunma.com.tr. Le serveur entrant est mail.semelsavunma.com.tr sur le port 993 en SSL/TLS. Utiliser l’adresse complète et le mot de passe de la boîte. Le certificat et la connexion TLS ont été vérifiés depuis le VDS. La connexion depuis un appareil externe et les mots de passe restent à vérifier. Le serveur web répond volontairement 404 à cette adresse. La soumission SMTP authentifiée pour les clients externes est désactivée. Ne pas utiliser le port 25 comme serveur d’envoi pour un client externe.

