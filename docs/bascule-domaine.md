# Basculer vers `semelsavunma.com.tr`

Constat du **9 décembre 2026** : le domaine sert encore le site précédent
(PHP derrière nginx, `Set-Cookie: PHPSESSID`, `<meta name="author" content="ikidijital">`).
`/robots.txt`, `/sitemap.xml`, `/llms.txt` et `/api/health` y répondent **404** ;
`/tr/urunler` aussi. La même version lancée en production sert les quatre en 200.

Tant que ce document n'est pas appliqué, aucun moteur ne voit le balisage décrit
dans le README. **La bascule n'est pas une opération technique isolée** : elle
change ce que voient les visiteurs, les moteurs et les clients qui ont l'adresse
en favori. Chaque étape ci-dessous se vérifie avant de passer à la suivante.

---

## 0. Ce qu'il faut avoir avant de commencer

| Élément | Où le vérifier |
|---|---|
| Projet Google Cloud + facturation active | `gcloud config get-value project` |
| `gcloud` installé et à jour | `gcloud version` |
| Base PostgreSQL managée et son URL **directe** (TCP) | console de l'hébergeur |
| Secrets `DATABASE_URL` et `JWT_SECRET` dans Secret Manager | `gcloud secrets list` |
| Accès à la zone DNS du domaine | panneau du registrar ou Cloud DNS |
| Accès au panneau du site actuel (pour l'arrêter, pas pour le modifier) | hébergeur actuel |

Ne copiez jamais une URL de base ou un secret dans un fichier du dépôt, une image
Docker ou un journal de CI.

---

## 1. Préparer l'application (sans toucher au domaine)

Le domaine continue de servir l'ancien site pendant toute cette étape : c'est
voulu, un visiteur ne doit jamais tomber sur une page cassée.

```bash
gcloud auth login
gcloud config set project <PROJECT_ID>
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com

# Dépôt d'images (une seule fois)
gcloud artifacts repositories create semel-savunma \
  --repository-format=docker --location=<REGION>
```

**Appliquer les migrations avant de déployer** : le conteneur d'exécution ne
contient ni `drizzle/migrations` ni `drizzle-kit`.

```bash
# Depuis un poste ou un runner contrôlé, avec l'URL directe de la base
DATABASE_URL='postgresql://…' pnpm run db:migrate
```

Vérifiez que la migration `0028_nettoyage_visuels_produit.sql` (nettoyage des
visuels produit) est bien passée : `SELECT count(*) FROM products WHERE image_key IS NULL;`
doit avoir augmenté de 25 par rapport à l'état précédent.

```bash
# Construire et publier l'image
gcloud builds submit --tag <REGION>-docker.pkg.dev/<PROJECT_ID>/semel-savunma/app:latest

# Déployer, sans encore annoncer le domaine
gcloud run deploy semel-savunma \
  --image <REGION>-docker.pkg.dev/<PROJECT_ID>/semel-savunma/app:latest \
  --region <REGION> --allow-unauthenticated --port 3000 \
  --set-env-vars NODE_ENV=production,DB_DRIVER=tcp,SITE_URL=https://semelsavunma.com.tr \
  --set-secrets DATABASE_URL=DATABASE_URL:latest,JWT_SECRET=JWT_SECRET:latest
```

> `SITE_URL` porte **déjà** l'adresse définitive, même si le domaine pointe
> encore ailleurs : canonical, hreflang, sitemap et `llms.txt` doivent annoncer
> l'adresse finale dès le premier jour, sans quoi les moteurs enregistrent
> l'adresse temporaire `*.run.app` et il faut ensuite tout corriger.

`DB_DRIVER` : `tcp` pour un PostgreSQL classique, `http` uniquement pour Neon.

Notez l'URL que Cloud Run attribue (par exemple
`https://semel-savunma-xxxx-<REGION>.a.run.app`).

---

## 2. Contrôler l'application sur son adresse temporaire

À faire **avant** de toucher au DNS. Une seule ligne rouge ici, et on arrête.

```bash
BASE=https://semel-savunma-xxxx-<REGION>.a.run.app

curl -s -o /dev/null -w '%{http_code}\n' $BASE/api/health      # 200
curl -s -o /dev/null -w '%{http_code}\n' $BASE/robots.txt      # 200
curl -s -o /dev/null -w '%{http_code}\n' $BASE/llms.txt        # 200
curl -s -o /dev/null -w '%{http_code}\n' $BASE/sitemap.xml     # 200
curl -s -o /dev/null -w '%{http_code}\n' $BASE/tr              # 200
curl -s -o /dev/null -w '%{http_code}\n' $BASE/tr/urunler      # 200
curl -s -o /dev/null -w '%{http_code}\n' $BASE/tr/urun/…       # 200 sur une référence réelle
```

Puis, dans un navigateur :

1. **Accueil** `/tr` : le logo, les images, le menu.
2. **Catalogue** : recherche, filtres, pagination, ouverture d'une fiche.
3. **Fiche produit** : galerie, bouton favori, demande de devis.
4. **Formulaire de contact** : envoi réel, réception du message de confirmation.
5. **Connexion admin** `/admin` : tableau de bord, catalogue, médiathèque.
6. **Connexion client** `/hesabim` : commande, suivi, favoris, profil.
7. **Page légale** et **page institutionnelle** : texte affiché, pas de clé brute.

Vérifiez aussi que l'adresse temporaire **n'est pas indexable** : elle doit
répondre `X-Robots-Tag: noindex, nofollow` (le code le fait pour tout hôte qui
n'est pas `SITE_URL`).

```bash
curl -sI $BASE/tr | grep -i x-robots-tag
```

---

## 3. Basculer le DNS

C'est le seul geste visible de l'extérieur. À faire à une heure creuse, en
sachant que la propagation prend de quelques minutes à quelques heures.

1. **Relever les enregistrements actuels** (`A`, `AAAA`, `CNAME`, `MX`, `TXT`)
   et les conserver hors ligne. Les enregistrements `MX` et `TXT` (messagerie,
   vérifications) **ne doivent pas** être touchés.
2. Rattacher `semelsavunma.com.tr` à Cloud Run via Firebase Hosting ou un
   répartiteur de charge externe global. Le mapping de domaine direct Cloud Run
   est encore en aperçu et Google ne le recommande pas pour la production.
3. Appliquer chez le registrar **les enregistrements DNS fournis par la
   configuration choisie**, après avoir abaissé le TTL (par exemple à 300 s).
   Ne remplacez pas les enregistrements d'e-mail (`MX`, SPF, DKIM, DMARC).
4. Définir `https://semelsavunma.com.tr` comme adresse canonique. Rediriger en
   `301` `www.semelsavunma.com.tr` vers le domaine nu, et l'ancien
   `semelsavunma.com` vers les chemins équivalents sur `.com.tr`. L'ancien site
   doit préserver les chemins dans ses redirections pour ne pas perdre les
   fiches produits et les signaux de recherche.
5. Attendre l'émission du certificat HTTPS par l'hébergement frontal, puis
   confirmer que les trois variantes redirigent vers l'adresse canonique.

---

## 4. Contrôler après la bascule

```bash
for p in /api/health /robots.txt /llms.txt /sitemap.xml /tr /tr/urunler; do
  printf '%-14s ' "$p"
  curl -s -o /dev/null -w '%{http_code}\n' "https://semelsavunma.com.tr$p"
done
```

Attendu : `200` partout, plus la redirection `301` de `/` vers `/tr`.

```bash
# Une seule adresse canonique, celle du domaine
curl -s https://semelsavunma.com.tr/tr | grep -o '<link rel="canonical"[^>]*>'
curl -sI https://semelsavunma.com.tr/ | grep -i '^location'
```

Vérifiez dans le navigateur, **sur le vrai domaine** : accueil, catalogue, fiche
produit, formulaire de contact, connexion admin, connexion client.

Puis, dans Google Search Console : ajouter la propriété si ce n'est pas fait,
soumettre `https://semelsavunma.com.tr/sitemap.xml`, et demander l'indexation
de l'accueil et du catalogue. Si la migration complète de `.com` vers `.com.tr`
est confirmée dans Search Console, utiliser aussi l'outil « Changement d'adresse ».

---

## 5. Arrêter l'ancien site

Ne le faites **qu'après** les contrôles de l'étape 4. Gardez l'ancien
hébergement actif (mais plus servi) au moins une semaine : c'est le filet de
sécurité si un enregistrement DNS doit être rétabli.

- Conservez une copie complète des fichiers et de la base de l'ancien site.
- Vérifiez que l'adresse de contact et les e-mails de notification pointent
  vers une boîte relevée (`QUOTE_NOTIFY_EMAIL`).

---

## 6. En cas de problème

| Symptôme | Cause probable | Geste |
|---|---|---|
| 502 / 503 sur le domaine | Service Cloud Run arrêté ou port incorrect | `gcloud run services describe semel-savunma` ; le conteneur écoute sur `PORT` |
| Page affichée sans styles | Ancien `index.html` en cache navigateur | Recharger sans cache ; le HTML est servi en `no-cache` |
| Erreur de base au chargement | Migration non appliquée ou URL TCP/HTTP inversée | Rejouer `pnpm run db:migrate`, vérifier `DB_DRIVER` |
| `/robots.txt` en 404 | Une couche intermédiaire (CDN, proxy) répond à la place de l'application | Vérifier l'ordre des règles chez le registrar / le proxy |
| Canonical en `*.run.app` | `SITE_URL` mal réglée | Corriger la variable et redéployer |

Le retour arrière se fait en rétablissant les enregistrements DNS relevés à
l'étape 3 : c'est la raison pour laquelle ils doivent être conservés.

---

## Ce qui reste à décider

- **Hébergeur de la base** : Cloud SQL, Neon ou autre — le document ne le
  suppose pas. `DB_DRIVER` en dépend.
- **DNS et frontal** : choisir Firebase Hosting ou le répartiteur de charge
  global avant de publier les nouveaux enregistrements.
- **Qui exécute la bascule** : chaque commande ci-dessus modifie un service
  distant ou un enregistrement public. Aucune n'est lancée par l'assistant.
