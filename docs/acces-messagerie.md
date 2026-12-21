# Consulter le courrier SEMEL

## Depuis le navigateur

1. Connectez-vous au [portail d’administration](https://semelsavunma.com.tr/fr/admin) avec un compte administrateur.
2. Ouvrez [Messagerie](https://semelsavunma.com.tr/fr/admin/mailbox) ou [la même page en turc](https://semelsavunma.com.tr/tr/admin/mailbox).
3. Dans le sélecteur de boîte, choisissez `info@semelsavunma.com.tr` ou `contact@semelsavunma.com.tr`. Les listes **Reçus** et **Envoyés** dépendent de l’adresse choisie.
4. Pour répondre, ouvrez le courrier puis utilisez **Répondre**. Pour écrire, cliquez sur **Nouveau message**. Vérifiez l’adresse d’expédition et les pièces jointes avant l’envoi.

Le dossier Rejets est associé à la boîte info. Si un élément manque, changez de page avant de filtrer. La recherche porte sur la page courante. La confirmation de mise en file indique que le serveur a accepté le message. La livraison se vérifie chez le destinataire.

**Modèles d’e-mails** affiche les aperçus. **Communication** permet de contrôler les transports. Pour lire le courrier, revenez à **Messagerie**. Le nom `mail.semelsavunma.com.tr` sert aux logiciels de courrier.

## Depuis un logiciel de courrier

| Réglage de réception | Valeur |
|---|---|
| Serveur IMAP | `mail.semelsavunma.com.tr` |
| Port et chiffrement | 993 avec SSL/TLS |
| Identifiant | Adresse complète de la boîte |
| Mot de passe | Mot de passe propre à cette boîte, distinct du compte administrateur |

Le service public de soumission SMTP pour ces logiciels n’est pas configuré. Utilisez la messagerie du portail pour envoyer. Si la boîte IMAP n’a pas encore de mot de passe définitif ou si celui-ci est perdu, le responsable du VDS peut le définir en console privée avec `sudo semel-inbound password info` ou `sudo semel-inbound password contact`. Une modification impose de reconnecter les logiciels de courrier concernés.

## Contrôle du 21 décembre 2026

Les listes des deux adresses ont chargé dans Chrome avec une session administrateur. Le [test de transport](https://github.com/kitokoh/semel-savunma-website/actions/runs/50738713740) a validé les certificats, IMAPS et l’acceptation des deux destinataires sans envoyer de message. L’authentification IMAP externe avec les mots de passe définitifs reste à vérifier.
