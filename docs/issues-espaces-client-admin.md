# Backlog — modernisation des espaces client et admin

Issues de travail pour la passe « espaces client & admin » de Semel Savunma.
Elles sont écrites ici (le dépôt n'a ni `gh` installé ni jeton d'API disponible
depuis la machine) et sont prêtes à être copiées dans GitHub Issues telles
quelles : chaque titre est repérable par son identifiant `CLI-`, `ADM-` ou `SYS-`.

**Méthode** : audit du code existant (`client/src/pages/client`, `client/src/pages/admin`,
`client/src/components/ui-kit.tsx`, `server/routers.ts`). Les libellés de
priorité suivent la convention : **P0** = bloquant ou promesse non tenue,
**P1** = confort quotidien de l'utilisateur, **P2** = finition.

---

## Épic A — Socle partagé (SYS)

### SYS-01 — Bibliothèque de composants d'interface unifiée — P0
**Labels** : `design-system`, `front`
Les pages client et admin réimplémentent chacune leurs tableaux, boutons de
filtre, messages de retour et états vides. Résultat : styles divergents
(admin sombre / client clair), duplications et régressions à chaque ajout.
**Critères d'acceptation**
- [ ] Composants `Button`, `Input`, `Select`, `Textarea`, `Table`, `Badge`, `Card`, `EmptyState` exposés par `ui-kit` avec variantes `light`/`dark`
- [ ] Aucune page client ou admin ne redéfinit un `<table className="dtable">` à la main
- [ ] Rendu identique à l'existant pour les pages déjà livrées (contrôle visuel)

### SYS-02 — Notifications et confirmations — P0
**Labels** : `ux`, `front`
Les retours d'action sont des paragraphes locaux (`msg`, `feedback`, `sent`),
souvent hors du champ de vision après une action.
**Critères d'acceptation**
- [ ] Un `ToastProvider` (succès / erreur / info) accessible (`role="status"`, `aria-live`)
- [ ] Les mutations admin et client passent par un toast
- [ ] Une boîte `ConfirmDialog` remplace les actions destructives sans confirmation
- [ ] Aucun `window.confirm` / `alert` dans le code

### SYS-03 — Tableau de données réutilisable (tri, recherche, pagination) — P0
**Labels** : `performance`, `front`
`admin.products.adminList` renvoie **3 561 lignes** et le tableau les affiche
toutes, sans recherche ni tri. Sur mobile, seul un défilement horizontal est
possible.
**Critères d'acceptation**
- [ ] Composant `DataTable` : tri par colonne, recherche locale, pagination, en-têtes collants
- [ ] Rendu carte sous `md` pour les colonnes clés (pas de simple scroll horizontal)
- [ ] Squelettes de chargement à la place du spinner plein écran

### SYS-04 — Accessibilité et navigation clavier des deux espaces — P1
**Labels** : `a11y`
Onglets de navigation encodés comme de simples liens, focus peu visible sur
fond sombre, messages de statut non annoncés.
**Critères d'acceptation**
- [ ] `aria-current="page"` sur l'onglet actif, navigation clavier complète
- [ ] Contraste ≥ 4,5:1 vérifié sur les textes `text-paper/50` de l'admin
- [ ] Piège de focus correct dans les panneaux de détail et menus déroulants
- [ ] Lien d'évitement (« Aller au contenu ») sur les deux espaces

---

## Épic B — Espace client (CLI)

### CLI-01 — Tableau de bord actionnable — P1
**Labels** : `client`, `ux`
Le tableau de bord n'affiche que 3 compteurs et les 5 dernières commandes.
**Critères d'acceptation**
- [ ] Bloc « commande en cours » avec la prochaine étape et un lien direct au suivi
- [ ] Raccourcis : nouvelle demande, catalogue, notification de virement
- [ ] Aucune donnée affichée si l'utilisateur n'a rien (état vide guidé)

### CLI-02 — Page « Mon profil » (nom, société, téléphone, mot de passe) — P2
**Labels** : `client`
Aucun moyen de corriger son nom ou de changer son mot de passe depuis l'espace.
**Critères d'acceptation**
- [ ] Procédure `users.updateProfile` protégée (nom, téléphone, société)
- [ ] Changement de mot de passe avec vérification de l'ancien
- [ ] Session et e-mails de commande utilisent les nouvelles coordonnées

### CLI-03 — Mot de passe oublié — P2
**Labels** : `client`, `auth`
Seule la connexion existe : un client qui perd son mot de passe est bloqué.
**Critères d'acceptation**
- [ ] Jeton à usage unique, expiration 30 min, stocké haché
- [ ] Page « mot de passe oublié » + page de réinitialisation, réponses neutres (pas d'énumération de comptes)
- [ ] Test serveur : jeton expiré refusé, jeton rejoué refusé

### CLI-04 — Recherche et tri dans mes commandes — P1
**Labels** : `client`
La liste charge toutes les commandes, sans filtre ni recherche par référence.
**Critères d'acceptation**
- [ ] Filtre par statut + recherche par référence (côté serveur)
- [ ] Pagination ou « charger plus »
- [ ] État vide distinct « aucune commande » / « aucun résultat pour ce filtre »

### CLI-05 — Récapitulatif de commande imprimable — P1
**Labels** : `client`
Le client ne peut pas archiver ni transmettre un bon de commande à son service achats.
**Critères d'acceptation**
- [ ] Bouton « Imprimer / PDF » sur le suivi de commande
- [ ] Feuille `@media print` propre (en-tête société, coordonnées, références, quantités, notes)
- [ ] Pas de dépendance PDF ajoutée : impression navigateur

### CLI-06 — Ré-commander en un clic — P2
**Labels** : `client`
Refaire une commande identique impose de retrouver chaque référence.
**Critères d'acceptation**
- [ ] Action « Ajouter au panier » depuis une commande passée
- [ ] Les références inactives sont ignorées avec un message explicite
- [ ] Redirection vers `/hesabim/yeni-siparis` avec le panier prérempli

### CLI-07 — Liste de références favorites — P2
**Labels** : `client`
Non repris de l'ancien site, mais demandé par les acheteurs récurrents.
**Critères d'acceptation**
- [ ] Table `favorites` (utilisateur + produit), bascule depuis la fiche produit
- [ ] Page `/hesabim/favoris` avec ajout au panier
- [ ] Route protégée, données filtrées par `ctx.user.id`

### CLI-08 — Affichage mobile des tableaux de commandes — P1
**Labels** : `client`, `mobile`
Les tableaux du portail débordent horizontalement sur téléphone.
**Critères d'acceptation**
- [ ] Chaque commande devient une carte lisible (référence, date, statut, action)
- [ ] Cible tactile ≥ 44 px sur les actions
- [ ] Vérifié à 375 px et 768 px

---

## Épic C — Espace admin (ADM)

### ADM-01 — Recherche, tri et pagination côté serveur des produits — P0
**Labels** : `admin`, `performance`
`adminList` charge tout le catalogue (3 561 lignes) en mémoire côté navigateur ;
le filtre par statut et la recherche ne sont pas côté serveur.
**Critères d'acceptation**
- [ ] `admin.productsPaged({ q, status, category, page })` avec `LIMIT/OFFSET` et compteur
- [ ] Recherche par code / NSN / P/N / désignation (5 langues)
- [ ] Temps de réponse < 300 ms sur 3 500 références (mesuré, pas supposé)
- [ ] Conservation de la fiche d'édition actuelle

### ADM-02 — Gestion des utilisateurs et des rôles — P0
**Labels** : `admin`, `auth`
L'admin ne peut ni lister les comptes, ni promouvoir un collègue, ni réinitialiser un accès.
**Critères d'acceptation**
- [ ] Page `/admin/utilisateurs` : e-mail, nom, rôle, date, nombre de commandes
- [ ] Promotion/rétrogradation `user` ↔ `admin` (impossible sur son propre compte, toujours ≥ 1 admin)
- [ ] Envoi d'un lien de réinitialisation (réutilise CLI-03)
- [ ] Toute action journalisée (audit) avec l'auteur

### ADM-03 — Recherche et filtres dans commandes, devis, avis, virements — P1
**Labels** : `admin`
Aujourd'hui : filtre par statut seulement, aucune recherche par référence, e-mail
ou société ; les avis ne sont pas filtrables.
**Critères d'acceptation**
- [ ] Champ de recherche unique par écran (référence, e-mail, société)
- [ ] Filtres combinables + compteurs par statut
- [ ] Paramètres reflétés dans l'URL (retour arrière et partage de lien)

### ADM-04 — Fiche produit : upload d'image et prévisualisation — P1
**Labels** : `admin`, `media`
Le champ image est un chemin texte (`imageKey`) ; aucune prévisualisation ni
upload depuis la fiche, alors que la médiathèque existe.
**Critères d'acceptation**
- [ ] Bouton « Choisir dans la médiathèque » + upload direct
- [ ] Prévisualisation avant enregistrement
- [ ] Erreur explicite si le fichier dépasse la limite serveur

### ADM-05 — Actions en masse sur le catalogue — P1
**Labels** : `admin`
Activer/désactiver ou reclasser 50 références exige 50 enregistrements.
**Critères d'acceptation**
- [ ] Sélection multiple + actions : activer, désactiver, changer catégorie/plateforme
- [ ] Procédure serveur transactionnelle, retour du nombre de lignes modifiées
- [ ] Invalidation du cache sitemap après l'opération

### ADM-06 — Export CSV des commandes, devis et abonnés — P1
**Labels** : `admin`, `export`
Pas d'extraction possible pour la comptabilité ou le suivi commercial.
**Critères d'acceptation**
- [ ] Export CSV respectant les filtres actifs
- [ ] Séparateur `;`, UTF-8 BOM (ouverture correcte dans Excel turc/français)
- [ ] Échappement des champs contenant `;`, guillemets ou retours à la ligne

### ADM-07 — Tableau de bord de pilotage — P1
**Labels** : `admin`, `analytics`
Le tableau de bord se limite à quelques compteurs, sans tendance ni priorités.
**Critères d'acceptation**
- [ ] Demandes non traitées en tête (devis, virements, avis masqués)
- [ ] Top 10 des références demandées et répartition par plateforme
- [ ] Évolution sur 30 jours des devis et commandes
- [ ] Données calculées en SQL agrégé (pas 3 500 lignes rapatriées)

### ADM-08 — Journal d'audit visible côté admin — P2
**Labels** : `admin`, `audit`
Les révisions CMS sont tracées, mais pas les changements de statut de commande,
de rôle ou de produit.
**Critères d'acceptation**
- [ ] Table `audit_log` (acteur, action, entité, avant/après, date)
- [ ] Écrans commande, produit, utilisateur : historique lisible
- [ ] Filtre par acteur et par période

### ADM-09 — Navigation admin modernisée — P1
**Labels** : `admin`, `ux`
Dix onglets horizontaux qui débordent sur écran moyen, sans recherche globale.
**Critères d'acceptation**
- [ ] Barre latérale repliable (icônes + libellés) sur `lg`, tiroir sur mobile
- [ ] Badge de compteur sur « Demandes » et « Messages »
- [ ] Palette de commandes (`Ctrl/⌘ + K`) : produits, commandes, devis

### ADM-10 — Responsive des écrans de gestion — P1
**Labels** : `admin`, `mobile`
Les tableaux de gestion sont inutilisables sous 900 px.
**Critères d'acceptation**
- [ ] Vue carte pour commandes, devis, messages et utilisateurs
- [ ] Panneaux de détail en plein écran sur mobile
- [ ] Vérifié à 375 px, 768 px et 1280 px

---

## Ordre de passage proposé

1. **Lot 1 — fondations** : SYS-01, SYS-02, SYS-03, puis ADM-01 (le plus gros gain de performance).
2. **Lot 2 — quotidien admin** : ADM-02, ADM-03, ADM-09, CLI-04, CLI-01.
3. **Lot 3 — confort et finition** : CLI-05, CLI-08, ADM-04, ADM-05, ADM-06, ADM-07, SYS-04.
4. **Lot 4 — options** : CLI-02, CLI-03, CLI-06, CLI-07, ADM-08, ADM-10.
