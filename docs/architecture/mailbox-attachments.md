# Pièces jointes Mailbox (VDS)

Dans **Administration → Mailbox**, les boîtes **Info** et **Contact**
permettent d’ajouter des fichiers à un message ou à une réponse avant
de cliquer sur **Envoyer**. Jusqu’à **3 fichiers**, **3 Mio par fichier**,
**5 Mio au total**. Formats admis : **PDF, PNG, JPEG, TXT UTF-8**.
La messagerie locale décide selon l’extension et les octets reçus, pas
selon le type annoncé par le navigateur. Elle écarte les autres
extensions, les archives, le HTML et divers contenus actifs évidents.
Ce filtre ne remplace pas un antivirus et ne garantit pas qu’un
document est inoffensif.

Les messages Reçus et Envoyés affichent la liste des pièces acceptées.
Le navigateur ne charge pas de prévisualisation, d’image distante
ou de pièce jointe en arrière-plan : **Télécharger** récupère un seul
fichier en binaire depuis le VDS. Le nom est assaini. Une empreinte SHA-256
de chaque pièce jointe est calculée par le pont local lors de l’ouverture
du message ; elle ne quitte pas le portail authentifié. L’API compare les
octets décodés et le nom, type, taille et index à la pièce explicitement
sélectionnée. Un fichier remplacé à taille égale ou une réponse non
canonique sont refusés ; actualiser le message plutôt que réessayer sans
vérification. Ce contrôle ne remplace ni l’authentification de l’expéditeur
ni l’analyse antivirus. Les anciennes archives SQLite sont revalidées
dans les limites habituelles ; un contenu invalide est inaccessible,
mais le texte du message reste lisible. Les pièces
jointes ou contenus intégrés incompatibles, surdimensionnés ou en
excès ne peuvent pas être ouverts dans Mailbox ; la lecture du texte
reste disponible. Les fichiers au-delà des limites de Mailbox peuvent
être gérés avec le client IMAP habituel si le serveur de messagerie
les a acceptés. Ouvrir seulement les fichiers d’une source de
confiance.

Les pièces jointes ne sont jamais jointes automatiquement à une
réponse ou transférées à l’aide à la rédaction IA. Il n’y a pas de
nouvel accès via Resend. Aucune clé, URL publique ou stockage cloud
supplémentaire n’est nécessaire. Les téléchargements et l’envoi
individuel sont réservés aux administrateurs authentifiés.

## Exploitation et limites

- Le navigateur vérifie nombre et tailles. Caddy applique une limite
  de 7 800 000 octets à `/trpc/mailbox.send` et aux lots tRPC
  contenant cette mutation. Elle ne change pas les autres routes
  (catalogue/médiathèque). Le code filtre aussi `Content-Length`,
  la liste et le total décodés. Le pont Mailbox rejette une requête trop
  grande avant de lire le corps et revalide le MIME, les fichiers,
  le nombre et le total avant toute remise à Postfix.
- L’encodage Base64 compte environ un tiers de plus que la taille
  des fichiers, avant les métadonnées et le corps du message. Lors
  du test de production, vérifier le seuil effectif de chaque
  proxy sur ce chemin, y compris CloudPanel/NGINX si le trafic y
  passe. Sa limite ne découle pas de celle de Caddy. Le navigateur
  distingue les limites par fichier, totales et de nombre des formats
  refusés. Il affiche également le total et l’espace disponible pour cet
  envoi. Un ajout refusé n’est jamais ignoré sans action explicite.
- Si Postfix annonce `SIZE`, le pont compare cette limite locale à la
  taille MIME complète avant la mise en file. Une réponse SMTP 552
  refuse le message localement, sans preuve concernant un quota du
  destinataire. Un message indiqué « en file » est accepté par Postfix,
  pas confirmé livré. Après un échec indéterminé, contrôler les messages
  Envoyés avant de réessayer. Les tests ne déterminent pas le plafond
  effectif du relais en production. La réponse élargie du pont est
  réservée au téléchargement explicite d’une pièce jointe.
- Le pont VDS archive les pièces d’un envoi Mailbox dans le volume
  privé SQLite `mail_sent`. L’empreinte de la requête inclut le fil et
  les fichiers ; une relance avec le même identifiant et le même contenu
  ne renvoie pas le courrier. Un refus de Postfix supprime les pièces
  de cet envoi ; en cas de remise incertaine, les règles de non-duplication
  restent en vigueur. Il n’y a pas de reprise des anciens messages
  envoyés ni de copie hors site supplémentaire.
- Déployer le nouveau pont avec l’application (pont en premier si les
  composants sont mis à jour séparément). Pendant un décalage de versions,
  les métadonnées sans empreinte sont affichées mais le bouton de téléchargement
  est désactivé avec une indication explicite ; un ancien navigateur doit
  actualiser la page. Aucun changement de protocole d’envoi ni de limites.
  L’application
  vérifie que le pont supporte les pièces jointes **avant** une remise
  avec fichier : une ancienne version du pont ne peut pas les supprimer
  silencieusement. L’envoi sans fichier reste inchangé.

## Vérifier avec des fichiers fictifs

Commencer sur une instance de test avec un compte administrateur. Préparer
un TXT UTF-8 ou un petit PDF inerte, ne contenant que du texte fictif et
aucune donnée personnelle ou opérationnelle. Vérifier dans un brouillon
qu’un format non admis ou un fichier fictif surdimensionné est rejeté ; ne
pas cliquer sur **Envoyer** pour ce contrôle.

Un test réel nécessite deux validations distinctes : la nécessité de
l’essai, puis l’approbation du brouillon exact (objet, corps et fichiers)
et de la boîte de test contrôlée qui le recevra. Pour un aller-retour, faire
également approuver la réponse exacte et sa destination (Info ou Contact).
Sans ces accords, rester à l’aperçu et aux contrôles sans envoi. Aucun
envoi vers un client, aucun transfert ni copie à un tiers supplémentaire.

Après approbation, effectuer un aller-retour convenu, sans relance
automatique. Vérifier l’acceptation locale et la réception distante
séparément ; télécharger le seul fichier d’essai via **Envoyés**, puis
celui de la réponse approuvée via **Reçus**. Comparer localement les
fichiers téléchargés à leurs originaux fictifs. Ouvrir un message ou
l’aide IA ne doit pas déclencher un téléchargement ni transmettre son
contenu. Noter uniquement le résultat des étapes, la version et l’heure ;
n’inscrire aucun contenu, fichier, adresse ni secret dans le compte rendu.

Les tests locaux `python3 -m unittest discover -s scripts -p test_mail_bridge.py`
et `pnpm vitest run server/mailbox.test.ts` utilisent des fixtures et
aucun service de messagerie ou de rédaction externe.
