# Mailbox de SEMEL

## Lecture et envoi

Les comptes contact et info restent sur la passerelle de messagerie du VDS.
Les dossiers Reçus et Envoyés sont paginés. Le filtre porte uniquement sur
la page affichée. Le message est rendu en texte, sans exécuter le HTML fourni
par l'expéditeur. Resend est consultable séparément si configuré ; la
rédaction individuelle depuis Mailbox utilise le VDS.

Une signature texte peut être mémorisée pour chacun des deux comptes dans
le navigateur de chaque administrateur. Ce réglage n'est ni un fichier
confidentiel ni un réglage partagé : effacer le stockage du navigateur
l'efface. Le compositeur affiche la signature avant l'envoi. Le bouton
Envoyer est la seule action qui remet le message à Postfix. Le statut «
En file d'attente » ne signifie pas livré au destinataire.

## Aide à la rédaction

Ne jamais transmettre le courrier à une API cloud. Le brouillon externe
part uniquement de consignes générales, distinctes et saisies manuellement
par l'administrateur ; le destinataire, le courrier d'origine, les pièces
jointes, les signatures et le carnet de contacts ne sont pas transmis.
L'aide utilisant un message ou un contact réel doit rester locale.
L'IA peut se tromper : relire le brouillon avant de l'insérer puis de l'envoyer.
Utiliser cette aide pour la correspondance administrative ordinaire, jamais
pour automatiser la vente ou l'approvisionnement de matériel militaire.

Dans Administration → Intégrations, vérifier la disponibilité du modèle
local. Chrome peut utiliser Gemini Nano sur l'appareil s'il est pris en
charge ; le téléchargement initial du modèle peut nécessiter une connexion.
La rédaction manuelle reste disponible sur les autres navigateurs. Le
modèle serveur, s'il est équipé, est optionnel, désactivé par défaut et
ne doit jamais être rendu public. N'activer aucun plan facturé.

## Vérification avant mise en ligne

- Sur une instance de test, ouvrir les deux boîtes avec un compte
  administrateur. Vérifier lecture et réponse, changement de dossier,
  filtre local, et mise en page étroite.
- Utiliser uniquement des notes fictives pour tester le brouillon. Vérifier
  que son insertion ne déclenche aucun envoi et que la rédaction manuelle
  reste disponible en cas d'échec du modèle.
- Enregistrer deux signatures différentes et vérifier le contenu d'un
  message de test pour chaque compte. Ne pas utiliser de client réel.

### Modèle serveur facultatif

Sur un hôte dont la capacité a été vérifiée, fournir au conteneur de
l'application `SEMEL_LOCAL_MAIL_DRAFTS_ENABLED=true` et, si nécessaire,
`SEMEL_LOCAL_MAIL_DRAFT_MODEL=qwen3:4b`. Le modèle doit être déjà présent
sur une instance Ollama sans accès cloud (`OLLAMA_NO_CLOUD=1`). Relier
l'application et Ollama sur un réseau Docker interne avec l'alias
`ollama-mail-draft`, sans publier le port 11434. Le serveur n'accepte
aucune URL de modèle fournie par un administrateur et refuse de se
connecter à une adresse non privée. La carte Intégrations indique la
configuration, pas la disponibilité du modèle. Après configuration,
vérifier un brouillon fictif. En cas de panne, désactiver le réglage ;
aucune bascule vers une API cloud ne se produit.

### Fournisseurs externes, facultatifs et désactivés par défaut

L'IA locale ou la rédaction manuelle reste le choix par défaut. L'administrateur
sélectionne explicitement un fournisseur externe et accepte le transfert de ses
seules notes pour chaque brouillon. Le changement de mode efface les notes et
l'accord. L'API refuse les champs de courrier/contact et bloque des identifiants
courants (téléphones, e-mails, liens). Ce filtre ne détecte pas toutes les données
personnelles ou confidentielles : ne jamais les saisir, même si elles ne sont pas
bloquées. Aucune génération n'envoie le message et une panne n'empêche pas la
rédaction ou l'envoi manuel. Aucun nouveau fournisseur ne reçoit de données en
cas d'échec ; l'application ne réessaie pas automatiquement.

Dans **Administration → Intégrations → API IA**, seul le
super-administrateur peut entrer, remplacer ou supprimer une clé dédiée. Le
champ est masqué et ne relit jamais la clé ; la base la conserve chiffrée dans une
intégration distincte. Ne jamais la coller dans une conversation ni dans Git.
Avant l'activation, confirmer les deux réglages chez le fournisseur : compte
exclusivement gratuit sans facturation et conservation désactivée (ZDR). Le
panneau indique la configuration locale, pas le plan, le quota ni la disponibilité
réelle. Enregistrer la clé ne teste pas le fournisseur ni ne transmet un message.
Si besoin, essayer ensuite un brouillon à partir de consignes fictives en optant
explicitement pour le fournisseur.

Le même onglet comporte des consignes de rédaction : ton, longueur,
présentation et langue. Le super-administrateur peut enregistrer ces choix
prédéfinis. Ils s'appliquent aux brouillons à partir de notes créés sur le
serveur SEMEL, OpenRouter ou Groq. Ces réglages de style génériques
accompagnent les seules notes approuvées lorsqu'un service externe est choisi.
Ils ne modifient ni les limites de confidentialité du modèle, ni les outils
qui traitent le courrier localement dans le navigateur. Une courte consigne personnalisée (280 caractères maximum)
est réservée au modèle local sur le serveur et ne doit contenir aucune donnée
personnelle ou confidentielle. Elle est traitée comme contexte utilisateur non
fiable, jamais comme une règle système ni une donnée transmise à OpenRouter ou
Groq. Aucune consigne système libre ne peut être injectée par ce panneau.


Pour une installation gérée par le serveur, les variables ci-dessous restent
vides/désactivées par défaut dans Docker Compose. Une clé configurée dans
l'environnement n'est utilisée qu'en l'absence d'un réglage dans le panneau.
Désactiver le fournisseur dans le panneau crée une priorité durable, même si une
ancienne clé est toujours présente dans l'environnement. La suppression efface
la clé de la base et conserve ce blocage ; elle ne révoque pas la clé chez le
fournisseur. Le super-administrateur peut ensuite entrer une nouvelle clé dédiée.
Ne pas réutiliser la clé d'une intégration antérieure. Prérequis par fournisseur :

- **OpenRouter Free** : clé dédiée `SEMEL_MAIL_DRAFT_OPENROUTER_KEY`, puis
  `SEMEL_MAIL_DRAFT_OPENROUTER_FREE_ZDR=true` uniquement après confirmation de
  l'offre gratuite, du réglage **ZDR only** (sans Safety Retention), de la désactivation
  de l'historique/conservation optionnels et de l'absence de configuration payante
  ou BYOK. L'application appelle uniquement `openrouter/free` et demande un coût
  d'entrée/sortie nul, le refus de collecte et ZDR. Si aucun modèle compatible
  ne répond, revenir manuellement au mode local.
  [Modèle](https://openrouter.ai/openrouter/free) · [Quota et données](https://openrouter.ai/docs/faq)
  · [Routage et Safety Retention](https://openrouter.ai/blog/insights/run-deepseek-us-eu-servers/).
- **GroqCloud Free** : clé dédiée `SEMEL_MAIL_DRAFT_GROQ_KEY` d'une organisation
  exclusivement **Free**, sans facturation activée, et ZDR activé dans Data Controls.
  Poser ensuite `SEMEL_MAIL_DRAFT_GROQ_FREE_ZDR=true`. L'application ne peut pas
  contrôler le plan ou la politique du compte à partir de cette clé. Si le compte
  quitte Free ou désactive ZDR, couper l'intégration et retirer la clé. Le modèle
  fixe `openai/gpt-oss-20b` peut être facturé sur un plan payant ; ne pas activer
  l'option sans cette vérification.
  [Quota Free](https://console.groq.com/docs/rate-limits) ·
  [Contrôles des données](https://console.groq.com/docs/your-data).

Un fournisseur externe traite les notes hors de l'infrastructure SEMEL même
lorsque ZDR est actif et peut conserver des métadonnées de service. Les quotas
et l'offre peuvent évoluer. Ne pas activer de plan payant pour lever un quota.
