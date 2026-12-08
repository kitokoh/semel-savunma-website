# Modèle de données

Le schéma PostgreSQL est défini dans [`drizzle/schema.ts`](../../drizzle/schema.ts)
et évolue par les migrations ordonnées de [`drizzle/migrations/`](../../drizzle/migrations/).
Le diagramme montre les relations explicites du schéma ; il ne remplace pas le
fichier Drizzle comme source de vérité.

```mermaid
erDiagram
  USERS {
    uuid id PK
    text email UK
    text password_hash
    text role
    text name
  }
  FILES {
    uuid id PK
    uuid owner_id FK
    text key UK
  }
  PRODUCT_CATEGORIES {
    uuid id PK
    text slug UK
    text name_tr
  }
  PRODUCTS {
    uuid id PK
    text code UK
    text nsn
    text platform
    boolean active
  }
  QUOTE_REQUESTS {
    uuid id PK
    text email
    text product_code
    text status
    boolean email_sent
  }
  RETURN_REQUESTS {
    uuid id PK
    text email
    text order_reference
    text status
  }
  ORDERS {
    uuid id PK
    uuid user_id FK
    text reference UK
    text status
  }
  ORDER_ITEMS {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    text product_code
    integer quantity
  }
  ORDER_EVENTS {
    uuid id PK
    uuid order_id FK
    text status
  }
  CONTENT_ENTRIES {
    uuid id PK
    text key
    text locale
    text page_slug
    uuid updated_by FK
  }
  SITE_PAGES {
    uuid id PK
    text slug UK
    text path
    boolean published
  }
  MEDIA {
    uuid id PK
    text storage_key UK
    uuid uploaded_by FK
  }
  MEDIA_BLOBS {
    uuid media_id PK, FK
    text data_base64
  }
  SITE_SETTINGS {
    uuid id PK
    text key UK
    text value
  }
  CONTENT_REVISIONS {
    uuid id PK
    uuid user_id FK
    text entity
    text entity_id
    text action
  }
  PRODUCT_REVIEWS {
    uuid id PK
    uuid product_id FK
    uuid user_id FK
    integer rating
  }
  TRANSFER_NOTICES {
    uuid id PK
    uuid user_id FK
    uuid order_id FK
    text status
  }
  NEWSLETTER_SUBSCRIBERS {
    uuid id PK
    text email UK
  }
  FAVORITES {
    uuid user_id PK, FK
    uuid product_id PK, FK
  }
  PASSWORD_RESETS {
    uuid id PK
    uuid user_id FK
    text token_hash
    timestamp expires_at
  }
  AUDIT_LOG {
    uuid id PK
    uuid actor_id
    text action
    text entity
  }

  USERS ||--o{ ORDERS : owns
  ORDERS ||--o{ ORDER_ITEMS : contains
  PRODUCTS o|--o{ ORDER_ITEMS : referenced_by
  ORDERS ||--o{ ORDER_EVENTS : tracks
  USERS o|--o{ FILES : owns
  USERS o|--o{ CONTENT_ENTRIES : edits
  USERS o|--o{ MEDIA : uploads
  MEDIA ||--o| MEDIA_BLOBS : stores
  USERS o|--o{ CONTENT_REVISIONS : authors
  PRODUCTS ||--o{ PRODUCT_REVIEWS : receives
  USERS o|--o{ PRODUCT_REVIEWS : writes
  USERS o|--o{ TRANSFER_NOTICES : submits
  ORDERS o|--o{ TRANSFER_NOTICES : referenced_by
  USERS ||--o{ FAVORITES : saves
  PRODUCTS ||--o{ FAVORITES : saved_as
  USERS ||--o{ PASSWORD_RESETS : requests
```

## Groupes fonctionnels

| Domaine | Tables | Fonction |
|---|---|---|
| Comptes et fichiers | `users`, `files`, `password_resets`, `audit_log` | Identité, fichiers applicatifs, réinitialisations et audit |
| Catalogue | `product_categories`, `products`, `product_reviews`, `favorites` | Références, catégories, avis et favoris |
| Commerce | `orders`, `order_items`, `order_events`, `quote_requests`, `return_requests`, `transfer_notices` | Commandes, suivi, devis, retours et avis de virement |
| CMS | `site_pages`, `content_entries`, `content_revisions`, `site_settings`, `media`, `media_blobs` | Pages, contenu éditorial, historique, réglages et images |
| Communication | `newsletter_subscribers` | Inscription à la lettre d’information |

## Relations sans contrainte SQL

- `products.category_slugs` contient des slugs ; il n’existe pas de table de
  jonction avec `product_categories`.
- `content_entries.page_slug` n’est pas une clé étrangère vers `site_pages`.
- `content_revisions.entity` et `entity_id` représentent une relation
  polymorphe et ne sont pas des clés étrangères.
- `audit_log.actor_id` est conservé sans contrainte FK.
- Les demandes publiques de devis et de retour ne nécessitent pas de compte.

## Multilingue et stockage

Le CMS conserve une ligne par paire `(key, locale)`. Les pages, produits et
médias stockent leurs champs traduits dans des colonnes dédiées. `media_blobs`
contient les octets encodés en base64, reliés à `media` par une FK avec cascade.
Les fichiers médias ne dépendent donc pas du disque temporaire d’un conteneur.
