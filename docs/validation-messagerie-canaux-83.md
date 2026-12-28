# Validation messagerie et canaux — issue #83

Note de recette pour la messagerie intégrée, les modèles et les notifications
e-mail / WhatsApp. **Aucun envoi réel n'est déclenché par les tests** : seuls
des comptes de test et des destinataires autorisés sont employés.

## Ce qui est couvert par des tests automatisés

| Sujet | Test | Ce qui est vérifié |
|---|---|---|
| Canaux désactivés | `server/services/email-channels.test.ts` | Les quatre canaux `email.notify.*` (`quotes`, `returns`, `newOrders`, `orderStatus`) à `false` renvoient `disabled` sans appeler le transport. |
| Destinataire de bureau | `server/services/email-channels.test.ts` | Seules les adresses `info@` / `contact@semelsavunma.com.tr` sont acceptées ; une adresse inconnue est rejetée. |
| Transport absent | `server/services/email-channels.test.ts` | Sans passerelle VDS, l'envoi renvoie `not_configured` et n'écrit rien. |
| Signature | `server/mailbox-signature.test.ts` | Signature texte bornée, révision optimiste, refus des caractères de contrôle. |
| Compteurs de boîte | `server/mailbox-notices.test.ts` | Seuls les compteurs persistés sont exposés ; pas de contenu de courriel. |
| Modèles administratifs | `server/admin-communication.test.ts` | Simulation sans envoi, planification manuelle, rôles. |
| Pièce jointe XLSX | `server/services/communication.test.ts` | Nom de fichier sûr, base64 valide, en-tête ZIP, MIME `multipart/mixed`. |

## Ce qui reste à faire manuellement (comptes de test uniquement)

1. Envoyer, recevoir, répondre et joindre un fichier depuis la messagerie
   intégrée avec un compte de test ; vérifier les statuts en cas de rejet.
2. Configurer chaque canal et ses modèles depuis l'administration, puis
   désactiver un canal et confirmer qu'aucun message ne part.
3. Tester une nouvelle commande côté gestion, puis le suivi devis et livraison
   côté client, en respectant le canal choisi et les consentements.
4. Vérifier la reprise après incident, la détection des doublons et les
   journaux expurgés. Ne jamais déclencher de campagne réelle pour la recette.

## Rappel de sécurité

- Ne jamais consigner de contenu de courriel ni d'adresse réelle dans les
  journaux de recette.
- Les tests n'utilisent que des adresses `@example.test`.
