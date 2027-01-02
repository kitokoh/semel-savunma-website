import { sql } from "drizzle-orm";
import { customType, pgTable, uuid, text, timestamp, index, bigint, integer, boolean, uniqueIndex, jsonb, primaryKey, numeric, date } from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below (DESIGN §5.1).
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  phone: text("phone"),
  company: text("company"),
  /**
   * Langue de l'interface du client (tr | fr | en | ar | ru). Sert notamment à
   * écrire les e-mails de suivi de commande dans la langue qu'il lit.
   */
  locale: text("locale").notNull().default("tr"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Security-only successful session events. No analytics, payload, tokens or raw headers.
export const loginSecurityEvents = pgTable("login_security_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  method: text("method").$type<"password" | "oauth">().notNull(),
  agentFamily: text("agent_family").notNull(),
  trustedIp: text("trusted_ip"),
}, (t) => [index("login_security_events_user_time_idx").on(t.userId, t.occurredAt.desc(), t.id.desc()), index("login_security_events_time_idx").on(t.occurredAt)]);

export const productionBackupControl = pgTable("production_backup_control", {
  id: integer("id").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  ready: boolean("ready").notNull().default(false),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
});

export const productionReleaseControl = pgTable("production_release_control", {
  id: integer("id").primaryKey(),
  maintenance: boolean("maintenance").notNull().default(false),
  maintenanceMessage: text("maintenance_message"),
  maintenanceUntil: timestamp("maintenance_until", { withTimezone: true }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productionReleaseDecisions = pgTable("production_release_decisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  action: text("action").$type<"deploy" | "rollback" | "maintenance_on" | "maintenance_off">().notNull(),
  tag: text("tag"),
  commitSha: text("commit_sha"),
  status: text("status").$type<"requested" | "running" | "succeeded" | "failed" | "rejected">().notNull().default("requested"),
  detail: text("detail"),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorEmail: text("actor_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (table) => [index("production_release_decisions_created_idx").on(table.createdAt.desc())]);

// Session identifiers contain no credential material. The corresponding JWT
// remains short lived and is accepted only while this row is active.
export const authSessions = pgTable("auth_sessions", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (table) => [
  index("auth_sessions_user_idx").on(table.userId, table.createdAt.desc()),
  index("auth_sessions_expiry_idx").on(table.expiresAt),
]);

export const productionBackupActivity = pgTable("production_backup_activity", {
  id: uuid("id").primaryKey().defaultRandom(),
  status: text("status").$type<"running" | "success" | "failed" | "skipped" | "enabled" | "disabled">().notNull(),
  reason: text("reason").$type<"setup" | "paused" | "external_media" | "budget" | "run_failed">(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (table) => [index("production_backup_activity_started_idx").on(table.startedAt.desc())]);

/** Provider credentials are encrypted with an application-derived AES-GCM key. */
export const integrationSettings = pgTable("integration_settings", {
  provider: text("provider").primaryKey(),
  settings: jsonb("settings").$type<Record<string, string>>().notNull().default({}),
  secretCiphertext: text("secret_ciphertext"),
  secretIv: text("secret_iv"),
  secretTag: text("secret_tag"),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Comptes liés à un fournisseur d identité (Google, Facebook, Microsoft…).
 * Un même client peut lier plusieurs fournisseurs ; (provider, subject) est
 * l identifiant stable que le fournisseur renvoie pour ce compte.
 */
export const userIdentities = pgTable("user_identities", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  providerUserId: text("provider_user_id").notNull(),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("user_identities_provider_subject_uq").on(t.provider, t.providerUserId),
  index("user_identities_user_idx").on(t.userId),
]);

/** États à usage unique du flux OAuth (anti-CSRF + PKCE). */
export const oauthStates = pgTable("oauth_states", {
  state: text("state").primaryKey(),
  provider: text("provider").notNull(),
  codeVerifier: text("code_verifier"),
  redirectTo: text("redirect_to"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A customer must explicitly opt in before transactional WhatsApp notices. */
export const userNotificationPreferences = pgTable("user_notification_preferences", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  emailEnabled: boolean("email_enabled").notNull().default(true),
  whatsappEnabled: boolean("whatsapp_enabled").notNull().default(false),
  whatsappPhone: text("whatsapp_phone"),
  whatsappConsentAt: timestamp("whatsapp_consent_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Commercial push is opt-in, independent of Android permissions and order updates. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull(),
  /** Consentement commercial explicite et révocable (#141). */
  marketingConsent: boolean("marketing_consent").notNull().default(false),
  marketingConsentAt: timestamp("marketing_consent_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pushDispatches = pgTable("push_dispatches", {
  id: uuid("id").primaryKey(),
  productCode: text("product_code"),
  campaignId: uuid("campaign_id"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  author: uuid("author").references(() => users.id, { onDelete: "set null" }),
  recipient: uuid("recipient").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"),
  accepted: integer("accepted").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("push_dispatches_created_idx").on(t.createdAt),
  index("push_dispatches_due_idx").on(t.status, t.scheduledAt),
  uniqueIndex("push_campaign_recipient_idx").on(t.campaignId, t.recipient),
  index("push_dispatches_inbox_idx").on(t.recipient, t.createdAt),
]);

/** Device tokens are stored per signed-in account and registered mobile app. */
export const pushDevices = pgTable("push_devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  app: text("app").$type<"stock" | "client">().notNull(),
  platform: text("platform").$type<"android">().notNull().default("android"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("push_devices_token_uq").on(table.token),
  index("push_devices_user_idx").on(table.userId),
  index("push_devices_app_idx").on(table.app),
]);

// SYSTEM TABLE — managed by the scaffold, written by server/_core/storage.ts.
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull().unique(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    contentType: text("content_type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId), index("files_created_idx").on(t.createdAt)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BUSINESS TABLES — Semel Savunma
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Catégories du catalogue (= rameau de plateforme, ex. « M-1117 Serisi »).
 * Le site d'origine en publie 20 ; `slug` reprend son adresse
 * (`/kategori/m-1117-serisi`), ce qui permet de garder le référencement.
 */
export const productCategories = pgTable(
  "product_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(), // m-1117-serisi
    nameTr: text("name_tr").notNull(),
    nameFr: text("name_fr").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    /** Nom russe (migration 0037) : absent = repli sur l'anglais. */
    nameRu: text("name_ru"),
    /** Nom ukrainien (migration 0054) : absent = repli sur l'anglais. */
    nameUk: text("name_uk"),
    /** Bandeau visuel de la catégorie. */
    imageKey: text("image_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("product_categories_slug_uq").on(t.slug), index("product_categories_order_idx").on(t.sortOrder)],
);

/**
 * Catalogue de références. Contenu trilingue (FR / TR / AR).
 *
 * `code` est la clé Naturelle : le code stock publié par la société. Les 3 479
 * références du site d'origine ont toutes un code stock distinct, elles servent
 * donc d'identifiant stable au ré-import (`ON CONFLICT (code) DO NOTHING`).
 *
 * `category` garde la famille fonctionnelle (mécanique, hydraulique…), `platform`
 * le nom de plateforme affiché, et `categorySlugs` les rameaux du catalogue :
 * une même pièce peut appartenir à plusieurs catégories sur le site d'origine,
 * d'où le tableau plutôt qu'une colonne simple.
 */
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(), // 5945-00-768-7083
    nsn: text("nsn"), // 2530-01-412-7788
    /** Part number d'origine (P/N) quand la fiche n'a pas de NSN. */
    partNumber: text("part_number"),
    /** Code stock du site d'origine (« Stok Kodu »). */
    stockCode: text("stock_code"),
    /** Code-barres de stock imprimé, indépendant des références métier. */
    barcode: text("barcode"),
    category: text("category").notNull(), // hydraulique | mecanique | electromecanique | transmission | structure
    platform: text("platform").notNull(), // M113 A2 / A3
    /** Rameaux de plateforme (slugs de `product_categories`). */
    categorySlugs: text("category_slugs").array().notNull().default(sql`ARRAY[]::text[]`),
    material: text("material"),
    nameFr: text("name_fr").notNull(),
    nameTr: text("name_tr").notNull(),
    nameEn: text("name_en"),
    nameAr: text("name_ar").notNull(),
    nameRu: text("name_ru"),
    /** Nom ukrainien (migration 0054) : absent = repli documenté. */
    nameUk: text("name_uk"),
    specFr: text("spec_fr"),
    specTr: text("spec_tr"),
    specEn: text("spec_en"),
    specAr: text("spec_ar"),
    specRu: text("spec_ru"),
    /** Spécification ukrainienne (migration 0054). */
    specUk: text("spec_uk"),
    imageKey: text("image_key"), // /images/xxx.jpg
    /** Références alternatives publiées sur la fiche d'origine (NSN, P/N). */
    alternates: text("alternates").array().notNull().default(sql`ARRAY[]::text[]`),
    /** Tableau technique de la fiche d'origine (FSG, NIIN, INC…). */
    attributes: jsonb("attributes").$type<{ label: string; value: string }[]>(),
    active: boolean("active").notNull().default(true),
    /** Quantité minimum de commande. 1 = pas de minimum (échantillon/numune accepté). */
    minOrderQty: integer("min_order_qty").notNull().default(1),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Dernière modification réelle d'une fiche : source du `<lastmod>` du sitemap. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("products_code_uq").on(t.code),
    uniqueIndex("products_barcode_uq").on(t.barcode),
    index("products_category_idx").on(t.category),
    index("products_active_idx").on(t.active),
    index("products_nsn_idx").on(t.nsn),
  ],
);

/** Prix internes par référence, planifiés sur une période et invisibles au catalogue public. */
export const productPrices = pgTable(
  "product_prices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("EUR"),
    /** Affiché dans le catalogue public uniquement si vrai. Faux par défaut. */
    publicVisible: boolean("public_visible").notNull().default(false),
    /** Prix d'un échantillon/numune (quantité 1 sous le minimum), optionnel. */
    sampleAmount: numeric("sample_amount", { precision: 14, scale: 2 }),
    /** Quantité minimale propre à cette ligne de prix (#186) ; NULL = minimum du produit. */
    minQty: integer("min_qty"),
    validFrom: date("valid_from").notNull(),
    validUntil: date("valid_until"),
    note: text("note"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("product_prices_product_period_idx").on(t.productId, t.validFrom, t.validUntil)],
);

/** Accès séparé au magasin : seuls les comptes explicitement autorisés opèrent. */
export const inventoryAccess = pgTable(
  "inventory_access",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("operator"), // viewer | operator | manager
    grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("inventory_access_user_uq").on(t.userId), index("inventory_access_role_idx").on(t.role)],
);

/** Réglages du magasin. Les fonctions sont proposées aux opérateurs, jamais imposées à chaque mouvement. */
export const inventorySettings = pgTable("inventory_settings", {
  id: integer("id").primaryKey().default(1),
  lotsEnabled: boolean("lots_enabled").notNull().default(true),
  serialsEnabled: boolean("serials_enabled").notNull().default(true),
  locationsEnabled: boolean("locations_enabled").notNull().default(true),
  enabledCodeTypes: text("enabled_code_types").array().notNull().default(sql`ARRAY['qrCode']::text[]`),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryLocations = pgTable(
  "inventory_locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(), // ex. MAG-A / R02-B04
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("inventory_locations_code_uq").on(t.code), index("inventory_locations_active_idx").on(t.active)],
);

/** Stock en vrac par référence/lot/emplacement, ou une ligne par numéro de série. */
export const inventoryBalances = pgTable(
  "inventory_balances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    stockKey: text("stock_key").notNull(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "restrict" }),
    lotCode: text("lot_code"),
    serialCode: text("serial_code"),
    locationId: uuid("location_id").references(() => inventoryLocations.id, { onDelete: "set null" }),
    quantity: integer("quantity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("inventory_balances_stock_key_uq").on(t.stockKey),
    uniqueIndex("inventory_balances_serial_uq").on(t.serialCode).where(sql`${t.serialCode} IS NOT NULL`),
    index("inventory_balances_product_idx").on(t.productId),
    index("inventory_balances_location_idx").on(t.locationId),
  ],
);

/** Journal immuable : une opération mobile est idempotente par identifiant client. */
export const inventoryMovements = pgTable(
  "inventory_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientOperationId: uuid("client_operation_id").notNull(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    quantity: integer("quantity").notNull(),
    lotCode: text("lot_code"),
    lotCodes: text("lot_codes").array().notNull().default(sql`ARRAY[]::text[]`),
    serialCodes: text("serial_codes").array().notNull().default(sql`ARRAY[]::text[]`),
    fromLocationId: uuid("from_location_id").references(() => inventoryLocations.id, { onDelete: "set null" }),
    toLocationId: uuid("to_location_id").references(() => inventoryLocations.id, { onDelete: "set null" }),
    reference: text("reference"),
    note: text("note"),
    actorId: uuid("actor_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("inventory_movements_operation_uq").on(t.clientOperationId),
    index("inventory_movements_created_idx").on(t.createdAt),
    index("inventory_movements_product_idx").on(t.productId),
  ],
);

/** Demandes de devis envoyées depuis le formulaire public. */
export const quoteRequests = pgTable(
  "quote_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fullName: text("full_name").notNull(),
    company: text("company"),
    email: text("email").notNull(),
    phone: text("phone"),
    country: text("country"),
    productCode: text("product_code"),
    quantity: text("quantity"),
    message: text("message").notNull(),
    locale: text("locale").notNull().default("fr"),
    status: text("status").notNull().default("new"), // new | read | quoted | closed
    emailSent: boolean("email_sent").notNull().default(false),
    emailError: text("email_error"),
    quotationUnitPrice: numeric("quotation_unit_price", { precision: 14, scale: 2 }),
    quotationCurrency: text("quotation_currency"),
    quotationValidUntil: date("quotation_valid_until"),
    quotationAdminNote: text("quotation_admin_note"),
    quotationSentAt: timestamp("quotation_sent_at", { withTimezone: true }),
    quotationEmailId: text("quotation_email_id"),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    submissionKey: text("submission_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("quotes_created_idx").on(t.createdAt),
    index("quotes_status_idx").on(t.status),
    index("quotes_email_idx").on(t.email),
    uniqueIndex("quote_requests_submission_key_uq").on(t.submissionKey),
  ],
);

export type RequestedPart = { id: string; code: string; name: string; quantity: number; minOrderQty?: number };
export const quoteProformaArchive = pgTable("quote_proforma_archive", {
  quoteId: uuid("quote_id").primaryKey().references(() => quoteRequests.id, { onDelete: "cascade" }),
  revision: integer("revision").notNull().default(1),
  number: text("number").notNull().unique(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  pdfBase64: text("pdf_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const quoteMailQueue = pgTable("quote_mail_queue", {
  quoteId: uuid("quote_id").primaryKey().references(() => quoteRequests.id, { onDelete: "cascade" }),
  items: jsonb("items").$type<RequestedPart[]>().notNull(),
  stage: text("stage").notNull().default("receipt"),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull().defaultNow(),
  attempts: integer("attempts").notNull().default(0),
  lease: uuid("lease"),
  receiptAt: timestamp("receipt_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  result: text("result"),
  errorStage: text("error_stage"),
}, t => [index("quote_mail_due_idx").on(t.dueAt).where(sql`${t.completedAt} is null`)]);

/**
 * Demandes d'annulation / retour / panne, reprises du formulaire
 * `/iade-ve-iptal-formu` du site d'origine (e-mail + numéro de commande).
 *
 * Le site d'origine ne publie pas de texte de politique au-delà des conditions
 * d'annulation et de retour ; on enregistre donc la demande et on la transmet
 * au service commercial, sans promettre de traitement automatique.
 */
export const returnRequests = pgTable(
  "return_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    orderReference: text("order_reference").notNull(),
    /** panne | iade | iptal */
    kind: text("kind").notNull().default("iade"),
    message: text("message"),
    locale: text("locale").notNull().default("tr"),
    status: text("status").notNull().default("new"), // new | read | closed
    emailSent: boolean("email_sent").notNull().default(false),
    emailError: text("email_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("returns_created_idx").on(t.createdAt), index("returns_email_idx").on(t.email)],
);

/** Commandes passées par un client connecté. */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(), // SS-2026-0001
    status: text("status").notNull().default("submitted"),
    // submitted | review | production | shipped | delivered | cancelled
    customerNote: text("customer_note"),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("orders_reference_uq").on(t.reference),
    index("orders_user_idx").on(t.userId),
    index("orders_status_idx").on(t.status),
    index("orders_created_idx").on(t.createdAt),
  ],
);

/** Lignes d'une commande. */
export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    productCode: text("product_code").notNull(),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull().default(1),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

/**
 * Documents d'une commande, notamment pour un acheteur à l'étranger :
 * le devis d'abord, puis la facture proforma, puis la facture, puis les
 * documents de transport. L'admin en dépose, le client les télécharge ; les
 * documents générés (récapitulatif PDF) sont marqués `generated`.
 */
export const orderDocuments = pgTable(
  "order_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    /** quote | proforma | invoice | packing | transport | custom */
    kind: text("kind").notNull().default("invoice"),
    /** Nom lisible par le client, dans sa langue. */
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    /** Les fichiers historiques restent dans le stockage de l'application. */
    storageKey: text("storage_key"),
    privateJpeg: customType<{ data: Buffer }>({ dataType: () => "bytea" })("private_jpeg"),
    size: bigint("size", { mode: "number" }),
    contentType: text("content_type"),
    /** true = produit par le site (récapitulatif PDF), false = déposé par l'admin. */
    generated: boolean("generated").notNull().default(false),
    locale: text("locale").notNull().default("tr"),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("order_documents_order_idx").on(t.orderId),
    index("order_documents_created_idx").on(t.createdAt),
  ],
);

/** Chronologie de suivi : un événement par changement de statut. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

// ─────────────────────────────────────────────────────────────────────────────
// CMS — contenu éditable depuis l'espace d'administration (type WordPress)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Une entrée de contenu = une clé de traduction, une langue, une valeur.
 * `key` reprend les clés du dictionnaire (`hero.title1`, `pos.lead1`…) : le
 * front lit la base d'abord et retombe sur le dictionnaire compilé quand aucune
 * ligne n'existe, donc une base vide n'empêche jamais le site de s'afficher.
 */
export const contentEntries = pgTable(
  "content_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    locale: text("locale").notNull(), // fr | en | ar | tr | ru | uk
    value: text("value").notNull(),
    /** Regroupement éditorial : hero, positioning, capabilities, contact… */
    section: text("section").notNull().default("general"),
    /** Page à laquelle l'entrée appartient (home, corporate, …). */
    pageSlug: text("page_slug").notNull().default("home"),
    /** Libellé lisible affiché dans l'éditeur. */
    label: text("label"),
    /** text | textarea | richtext | image */
    kind: text("kind").notNull().default("text"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("content_entries_key_locale_uq").on(t.key, t.locale),
    index("content_entries_page_idx").on(t.pageSlug),
    index("content_entries_section_idx").on(t.section),
  ],
);

/** Pages du site : navigation, publication, SEO par langue. */
export const sitePages = pgTable(
  "site_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(), // home | corporate | capabilities | products | contact
    path: text("path").notNull(), // / | /kurumsal | …
    titleFr: text("title_fr").notNull(),
    titleEn: text("title_en"),
    titleAr: text("title_ar"),
    titleTr: text("title_tr"),
    titleRu: text("title_ru"),
    titleUk: text("title_uk"),
    seoTitleFr: text("seo_title_fr"),
    seoTitleEn: text("seo_title_en"),
    seoTitleAr: text("seo_title_ar"),
    seoTitleTr: text("seo_title_tr"),
    seoTitleRu: text("seo_title_ru"),
    seoTitleUk: text("seo_title_uk"),
    seoDescFr: text("seo_desc_fr"),
    seoDescEn: text("seo_desc_en"),
    seoDescAr: text("seo_desc_ar"),
    seoDescTr: text("seo_desc_tr"),
    seoDescRu: text("seo_desc_ru"),
    seoDescUk: text("seo_desc_uk"),
    /** Page système : son gabarit est codé, on n'édite que son contenu. */
    system: boolean("system").notNull().default(true),
    published: boolean("published").notNull().default(true),
    inNav: boolean("in_nav").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("site_pages_slug_uq").on(t.slug), index("site_pages_order_idx").on(t.sortOrder)],
);

/** Médiathèque : images du site, avec texte alternatif par langue. */
export const catalogueLabels = pgTable("catalogue_labels", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  code: text("code").notNull(),
  nsn: text("nsn").notNull(),
  title: text("title").notNull(),
  template: text("template").$type<"semel" | "compact" | "technical">().notNull(),
  /** Champs optionnels : renseignés uniquement depuis la fiche vérifiée. */
  lot: text("lot"),
  serial: text("serial"),
  location: text("location"),
  barcode: text("barcode"),
  qr: text("qr"),
  marginMm: integer("margin_mm"),
  /** Dimensions personnalisées en mm (#149) ; NULL = gabarit du modèle. */
  widthMm: integer("width_mm"),
  heightMm: integer("height_mm"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("catalogue_labels_by_product").on(t.productId, t.createdAt.desc())]);

export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Clé de stockage (ex. `cms/1712-hero.jpg`) ou chemin public `/images/…`. */
    storageKey: text("storage_key").notNull(),
    /** URL servie au navigateur (`/app-storage/…` ou `/images/…`). */
    url: text("url").notNull(),
    filename: text("filename").notNull(),
    contentType: text("content_type"),
    size: bigint("size", { mode: "number" }),
    width: integer("width"),
    height: integer("height"),
    altFr: text("alt_fr"),
    altEn: text("alt_en"),
    altAr: text("alt_ar"),
    altTr: text("alt_tr"),
    altRu: text("alt_ru"),
    altUk: text("alt_uk"),
    /** Rôle éditorial : hero, section, product, logo… */
    folder: text("folder").notNull().default("general"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [uniqueIndex("media_storage_key_uq").on(t.storageKey), index("media_folder_idx").on(t.folder)],
);

/** Réglages globaux du site (coordonnées, réseaux, mentions). */
export const siteSettings = pgTable(
  "site_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    value: text("value").notNull().default(""),
    /** Libellé affiché dans l'écran Réglages. */
    label: text("label"),
    group: text("group").notNull().default("general"),
    kind: text("kind").notNull().default("text"), // text | textarea | email | tel | url
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("site_settings_key_uq").on(t.key)],
);

/** Journal des modifications de contenu (qui, quand, avant → après). */
export const contentRevisions = pgTable(
  "content_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entity: text("entity").notNull(), // content | page | media | setting
    entityId: text("entity_id").notNull(),
    key: text("key"),
    locale: text("locale"),
    before: text("before"),
    after: text("after"),
    action: text("action").notNull().default("update"), // create | update | delete
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    userEmail: text("user_email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("content_revisions_entity_idx").on(t.entity, t.entityId),
    index("content_revisions_created_idx").on(t.createdAt),
  ],
);

/**
 * Octets d'un média, stockés en base (base64) plutôt que sur le disque.
 * Raison : l'application tourne dans un conteneur sans volume persistant
 * (Cloud Run / Docker) — un fichier écrit sur disque disparaît au redéploiement.
 * Une image de site pèse quelques centaines de Ko : le coût est acceptable et
 * la médiathèque survit à chaque mise en production sans configuration.
 */
export const mediaBlobs = pgTable("media_blobs", {
  mediaId: uuid("media_id")
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  dataBase64: text("data_base64").notNull(),
  contentType: text("content_type").notNull().default("image/jpeg"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Parité avec le site d'origine : avis produits, virements, newsletter
// ─────────────────────────────────────────────────────────────────────────────

/** Private correspondence and product returns, scoped through the order line. */
export const orderSupport = pgTable("order_support", {
  id: uuid("id").primaryKey().defaultRandom(),
  itemId: uuid("item_id").notNull().references(() => orderItems.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  quantity: integer("quantity"),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"),
  reply: text("reply"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("support_item_idx").on(t.itemId),
  uniqueIndex("support_active_return").on(t.itemId).where(sql`"kind" = 'return' AND "status" IN ('new','processing','approved')`),
]);

/**
 * Avis laissés sur une fiche produit — repris de l'onglet « Yorumlar » du site
 * d'origine. Un avis est publié par défaut et l'administration peut le masquer;
 * le nom affiché est celui du compte, jamais l'e-mail.
 */
export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    email: text("email"),
    rating: integer("rating").notNull().default(5),
    body: text("body").notNull(),
    /** published | hidden */
    status: text("status").notNull().default("published"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("reviews_product_idx").on(t.productId, t.createdAt),
    index("reviews_status_idx").on(t.status),
  ],
);

/**
 * Notification de virement bancaire — formulaire `/hesabim/havale-bildirim`
 * du site d'origine. Rattachée à une commande du client connecté.
 */
export const transferNotices = pgTable(
  "transfer_notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    orderReference: text("order_reference").notNull(),
    payerName: text("payer_name").notNull(),
    amount: text("amount").notNull(),
    bank: text("bank"),
    transferDate: text("transfer_date"),
    note: text("note"),
    /** new | read | confirmed */
    status: text("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transfers_created_idx").on(t.createdAt),
    index("transfers_status_idx").on(t.status),
  ],
);

/** Inscription à la lettre d'information (« Kampanyalardan Haberdar Olun »). */
export const newsletterSubscribers = pgTable(
  "newsletter_subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    locale: text("locale").notNull().default("tr"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("newsletter_email_uq").on(t.email)],
);

// ─────────────────────────────────────────────────────────────────────────────
// Modernisation des espaces client et admin (backlog docs/issues-…)
// ─────────────────────────────────────────────────────────────────────────────

/** Favoris d'un client (CLI-07). Clé composite : un produit une fois par compte. */
export const favorites = pgTable(
  "favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.productId] }),
    index("favorites_user_idx").on(t.userId),
  ],
);

/**
 * Jeton de réinitialisation de mot de passe (CLI-03). Seul le hachage SHA-256
 * est stocké ; le jeton en clair n'existe que dans le lien envoyé au client.
 */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_resets_token_idx").on(t.tokenHash), index("password_resets_user_idx").on(t.userId)],
);

/** Journal d'audit des actions d'administration (ADM-08). */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_entity_idx").on(t.entity)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BLOG — articles publiés depuis Admin → Blog.
//
// Un article existe en SIX langues dans une seule ligne : une colonne par
// langue pour chaque champ traduisible (titre, résumé, corps, SEO). Ce choix
// évite une table de traductions à joindre pour afficher une liste, et il rend
// impossible un article publié dont une langue manquerait de corps : l'admin
// affiche la couverture langue par langue (voir `blog_posts_*_coverage`).
//
// `body_*` contient un Markdown restreint (titres ##/###, paragraphes, listes,
// citations, gras/italique, liens). Il est rendu par le serveur et par le
// client avec le même convertisseur : aucun HTML saisi n'est injecté tel quel.
// ─────────────────────────────────────────────────────────────────────────────
export const blogCategories = pgTable(
  "blog_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    nameFr: text("name_fr").notNull(),
    nameTr: text("name_tr"),
    nameEn: text("name_en"),
    nameAr: text("name_ar"),
    nameRu: text("name_ru"),
    nameUk: text("name_uk"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("blog_categories_slug_uq").on(t.slug), index("blog_categories_order_idx").on(t.sortOrder)],
);

export const blogPosts = pgTable(
  "blog_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    categoryId: uuid("category_id").references(() => blogCategories.id, { onDelete: "set null" }),
    coverUrl: text("cover_url"),
    authorName: text("author_name").notNull().default("Semel Savunma"),
    status: text("status").notNull().default("draft"), // draft | published
    publishedAt: timestamp("published_at", { withTimezone: true }),
    featured: boolean("featured").notNull().default(false),
    readingMinutes: integer("reading_minutes").notNull().default(4),
    tags: text("tags").notNull().default(""),

    titleTr: text("title_tr").notNull(),
    titleFr: text("title_fr"),
    titleEn: text("title_en"),
    titleAr: text("title_ar"),
    titleRu: text("title_ru"),
    titleUk: text("title_uk"),

    excerptTr: text("excerpt_tr").notNull().default(""),
    excerptFr: text("excerpt_fr"),
    excerptEn: text("excerpt_en"),
    excerptAr: text("excerpt_ar"),
    excerptRu: text("excerpt_ru"),
    excerptUk: text("excerpt_uk"),

    bodyTr: text("body_tr").notNull().default(""),
    bodyFr: text("body_fr"),
    bodyEn: text("body_en"),
    bodyAr: text("body_ar"),
    bodyRu: text("body_ru"),
    bodyUk: text("body_uk"),

    seoTitleTr: text("seo_title_tr"),
    seoTitleFr: text("seo_title_fr"),
    seoTitleEn: text("seo_title_en"),
    seoTitleAr: text("seo_title_ar"),
    seoTitleRu: text("seo_title_ru"),
    seoTitleUk: text("seo_title_uk"),
    seoDescTr: text("seo_desc_tr"),
    seoDescFr: text("seo_desc_fr"),
    seoDescEn: text("seo_desc_en"),
    seoDescAr: text("seo_desc_ar"),
    seoDescRu: text("seo_desc_ru"),
    seoDescUk: text("seo_desc_uk"),

    views: integer("views").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("blog_posts_slug_uq").on(t.slug),
    index("blog_posts_status_idx").on(t.status, t.publishedAt),
    index("blog_posts_category_idx").on(t.categoryId),
  ],
);

/**
 * Terminologie du catalogue — trois tables de référence partagées par le
 * service de traduction (`server/catalogue-terminologie.ts`) et l'admin.
 *
 * Le catalogue d'origine porte ses désignations de pièces en anglais abrégé
 * (« HOSE ASSEM », « DİŞLİ, DÜZ ») : ces tables donnent, pour chaque libellé et
 * chaque plateforme, la formulation retenue dans les six langues. Rien n'est
 * deviné à la volée : une fiche dont le libellé n'y figure pas est signalée
 * comme non traduite plutôt que traduite au hasard.
 */
export const productTermTypes = pgTable(
  "product_term_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    nameTr: text("name_tr").notNull(),
    nameFr: text("name_fr"),
    nameEn: text("name_en"),
    nameAr: text("name_ar"),
    nameRu: text("name_ru"),
    nameUk: text("name_uk"),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("product_term_types_code_uq").on(t.code)],
);

export const productTermTranslations = pgTable(
  "product_term_translations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Libellé tel qu'il apparaît dans `products.name_tr` / `name_en`. */
    source: text("source").notNull(),
    /** Langue du libellé source : `en` le plus souvent, `tr` sinon. */
    sourceLang: text("source_lang").notNull().default("en"),
    /** Code de famille (`product_term_types.code`) quand il est connu. */
    typeCode: text("type_code"),
    nameTr: text("name_tr"),
    nameFr: text("name_fr"),
    nameEn: text("name_en"),
    nameAr: text("name_ar"),
    nameRu: text("name_ru"),
    nameUk: text("name_uk"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("product_term_translations_source_uq").on(t.source),
    index("product_term_translations_type_idx").on(t.typeCode),
  ],
);

export const productPlatforms = pgTable(
  "product_platforms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Valeur stockée dans `products.platform` (libellé turc du site d'origine). */
    source: text("source").notNull(),
    nameTr: text("name_tr").notNull(),
    nameFr: text("name_fr"),
    nameEn: text("name_en"),
    nameAr: text("name_ar"),
    nameRu: text("name_ru"),
    nameUk: text("name_uk"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("product_platforms_source_uq").on(t.source)],
);

// ── Module de prospection ────────────────────────────────────────────────────
export const prospectCampaigns = pgTable("prospect_campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  brief: text("brief"),
  /** Plafond d'envois par jour calendaire (Europe/Istanbul) pour cette campagne. */
  dailyLimit: integer("daily_limit").notNull().default(50),
  /** Validation automatique des brouillons (sans revue humaine) quand activée. */
  autoApprove: boolean("auto_approve").notNull().default(false),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const publicActivityGrants = pgTable("public_activity_grants", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  grantId: uuid("grant_id").notNull().unique(),
  savedAt: timestamp("saved_at", { withTimezone: true }).notNull(),
});
export const publicActivityEvents = pgTable("public_activity_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => publicActivityGrants.userId, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("public_activity_owner_idx").on(t.userId,t.createdAt.desc(),t.id.desc()),
  index("public_activity_recent_idx").on(t.createdAt.desc(),t.id.desc())]);

export const prospectCases = pgTable("prospect_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  emailKey: text("email_key").notNull().unique(),
  ownerId: uuid("owner_id").notNull().references(() => users.id),
  colleagueId: uuid("colleague_id").references(() => users.id, { onDelete: "set null" }),
  customerId: uuid("customer_id").references(() => users.id, { onDelete: "set null" }),
  stage: text("stage").notNull().default("new"),
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("prospect_cases_owner_idx").on(t.ownerId), index("prospect_cases_colleague_idx").on(t.colleagueId)]);

export const prospectContacts = pgTable(
  "prospect_contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id").notNull().references(() => prospectCampaigns.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    ownerName: text("owner_name"),
    interest: text("interest"),
    source: text("source").notNull().default("import"),
    sourceUrl: text("source_url"),
    status: text("status").notNull().default("pending"),
    draftLocale: text("draft_locale").notNull().default("fr"),
    subject: text("subject"),
    body: text("body"),
    error: text("error"),
    approvedBy: uuid("approved_by"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    messageId: text("message_id"),
    qualification: text("qualification"), // client | prospect | in_progress | do_not_contact | null
    qualificationNote: text("qualification_note"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    sequenceStep: integer("sequence_step").notNull().default(0),
    lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    replyOutcome: text("reply_outcome"), // interested | not_interested | converted | null
    nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
    followUpCount: integer("follow_up_count").notNull().default(0),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    /** Fournisseur IA qui a rédigé le brouillon (openrouter, groq, cloudflare, ibm, ollama, template). */
    draftProvider: text("draft_provider"),
    /** Brouillon validé automatiquement (campagne en validation automatique). */
    autoApproved: boolean("auto_approved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("prospect_contacts_campaign_email_uq").on(t.campaignId, sql`lower(${t.email})`),
    index("prospect_contacts_campaign_status_idx").on(t.campaignId, t.status),
    index("prospect_contacts_scheduled_idx").on(t.status, t.scheduledAt),
    uniqueIndex("prospect_one_delivery_per_address").on(sql`lower(${t.email})`).where(sql`${t.status} = 'sending'`),
    index("prospect_contacts_email_idx").on(sql`lower(${t.email})`),
  ],
);

/** Signaux d'apprentissage (modifications, approbations, rejets, réponses). */
export const prospectLearning = pgTable("prospect_learning", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").references(() => prospectCampaigns.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").references(() => prospectContacts.id, { onDelete: "set null" }),
  kind: text("kind").notNull(), // edit | approve | reject | reply | auto_approve
  locale: text("locale"),
  signal: jsonb("signal").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("prospect_learning_campaign_idx").on(t.campaignId, t.createdAt),
  index("prospect_learning_kind_idx").on(t.kind, t.createdAt),
]);

/** Adresses à ne plus jamais prospecter (désinscription, client, demande explicite). */
export const prospectSuppressions = pgTable("prospect_suppressions", {
  email: text("email").primaryKey(),
  reason: text("reason").notNull().default("unsubscribe"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Parcours de commande client : réception → offre → acceptation → proforma
// signée → facture émise via l'intégration e-Fatura turque.
// ─────────────────────────────────────────────────────────────────────────────

export type CustomerOrderLine = {
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: string;
};

export const customerOrders = pgTable(
  "customer_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerCompany: text("customer_company"),
    customerPhone: text("customer_phone"),
    customerAddress: text("customer_address"),
    customerCountry: text("customer_country"),
    /** VKN / TCKN pour la facture électronique turque. */
    customerTaxId: text("customer_tax_id"),
    customerTaxOffice: text("customer_tax_office"),
    locale: text("locale").notNull().default("fr"),
    currency: text("currency").notNull().default("EUR"),
    items: jsonb("items").$type<CustomerOrderLine[]>().notNull().default([]),
    /** received | offer_sent | accepted | proforma_sent | proforma_signed | invoiced */
    status: text("status").notNull().default("received"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("customer_orders_reference_uq").on(t.reference),
    index("customer_orders_status_idx").on(t.status),
    index("customer_orders_email_idx").on(t.customerEmail),
    index("customer_orders_created_idx").on(t.createdAt),
  ],
);

export const customerOrderDocuments = pgTable(
  "customer_order_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => customerOrders.id, { onDelete: "cascade" }),
    /** offer | proforma | invoice */
    kind: text("kind").notNull(),
    number: text("number").notNull(),
    /** Jeton public à usage unique (haché) : lien d'acceptation / de signature. */
    tokenHash: text("token_hash"),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
    amount: numeric("amount", { precision: 14, scale: 2 }),
    currency: text("currency"),
    validUntil: date("valid_until"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentTo: text("sent_to"),
    deliveryStatus: text("delivery_status"), // sent | failed
    deliveryDetail: text("delivery_detail"),
    messageId: text("message_id"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedBy: text("accepted_by"),
    acceptedIp: text("accepted_ip"),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    signedName: text("signed_name"),
    signedIp: text("signed_ip"),
    /** Réponse du fournisseur e-Fatura (UUID GİB, statut, erreur). */
    providerUuid: text("provider_uuid"),
    providerStatus: text("provider_status"),
    providerError: text("provider_error"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    pdfBase64: text("pdf_base64"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("customer_order_documents_order_idx").on(t.orderId),
    uniqueIndex("customer_order_documents_token_uq").on(t.tokenHash),
    index("customer_order_documents_kind_idx").on(t.kind),
  ],
);

/** Rubrique « Veille » : liens utiles ajoutés par les administrateurs. */
export const prospectVeilleLinks = pgTable("prospect_veille_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  linkKey: text("link_key").notNull().unique(),
  category: text("category").notNull(),
  label: text("label").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  archived: boolean("archived").notNull().default(false),
});

/** Historique des visites des liens de veille (qui, quand, combien de fois). */
export const prospectVeilleVisits = pgTable(
  "prospect_veille_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    linkKey: text("link_key").notNull(),
    userId: uuid("user_id"),
    userLabel: text("user_label"),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("prospect_veille_visits_link_idx").on(t.linkKey, t.visitedAt),
  ],
);

export const customerOrderPackingLists = pgTable(
  "customer_order_packing_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => customerOrders.id, { onDelete: "restrict" }),
    number: text("number").notNull(),
    /** forwarder | carrier */
    partnerType: text("partner_type").notNull().default("forwarder"),
    partnerName: text("partner_name").notNull(),
    partnerEmail: text("partner_email"),
    partnerContact: text("partner_contact"),
    partnerAddress: text("partner_address"),
    trackingNumber: text("tracking_number"),
    incoterm: text("incoterm"),
    packages: integer("packages").notNull().default(1),
    grossWeightKg: numeric("gross_weight_kg", { precision: 12, scale: 2 }),
    netWeightKg: numeric("net_weight_kg", { precision: 12, scale: 2 }),
    notes: text("notes"),
    /** draft | ready | sent */
    status: text("status").notNull().default("draft"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentTo: text("sent_to"),
    deliveryStatus: text("delivery_status"),
    deliveryDetail: text("delivery_detail"),
    messageId: text("message_id"),
    pdfBase64: text("pdf_base64"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("customer_order_packing_lists_order_idx").on(t.orderId),
    uniqueIndex("customer_order_packing_lists_number_uq").on(t.number),
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// Bulletin de stock opt-in (issue #185)
// ─────────────────────────────────────────────────────────────────────────────

/** Consentement explicite d'un destinataire au bulletin de disponibilité. */
export const stockBulletinOptIns = pgTable(
  "stock_bulletin_opt_ins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    locale: text("locale").notNull().default("fr"),
    /** Preuve de consentement : date d'acceptation explicite. */
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    consentSource: text("consent_source").notNull(),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    excluded: boolean("excluded").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("stock_bulletin_opt_ins_email_uq").on(sql`lower(${t.email})`),
    index("stock_bulletin_opt_ins_active_idx").on(t.excluded, t.unsubscribedAt),
  ],
);

/** Planification récurrente du bulletin (une seule ligne active). */
export const stockBulletinSchedules = pgTable(
  "stock_bulletin_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Keep the id if a list disappears. A missing list must never mean "all subscribers".
    campaignId: uuid("campaign_id"),
    frequency: text("frequency").notNull().default("weekly"),
    weekday: integer("weekday"),
    dayOfMonth: integer("day_of_month"),
    hourUtc: integer("hour_utc").notNull().default(8),
    categories: text("categories").array().notNull().default(sql`ARRAY[]::text[]`),
    references: text("references").array().notNull().default(sql`ARRAY[]::text[]`),
    showQuantities: boolean("show_quantities").notNull().default(true),
    enabled: boolean("enabled").notNull().default(false),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    lastSlotKey: text("last_slot_key"),
    lastError: text("last_error"),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stock_bulletin_schedules_due_idx").on(t.enabled, t.nextRunAt)],
);

export const scheduledGreetings = pgTable("scheduled_greetings", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => users.id),
  campaign: text("campaign").notNull(),
  mode: text("mode").notNull(),
  dueAt: timestamp("due_at", {withTimezone:true}).notNull(),
  status: text("status").notNull().default("pending"),
  payload: jsonb("payload"),
  audienceCount: integer("audience_count").notNull(),
  sent: integer("sent").notNull().default(0),
  skipped: integer("skipped").notNull().default(0),
  createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", {withTimezone:true}).notNull().defaultNow(),
}, t => [index("scheduled_greetings_due_idx").on(t.mode,t.status,t.dueAt)]);

/** Historique des envois : contenu, audience, planification, erreurs, annulation. */
export const stockBulletinRuns = pgTable(
  "stock_bulletin_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slotKey: text("slot_key").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    audience: integer("audience").notNull().default(0),
    sent: integer("sent").notNull().default(0),
    failed: integer("failed").notNull().default(0),
    /** scheduled | manual | test */
    trigger: text("trigger").notNull().default("manual"),
    /** sent | partial | failed | cancelled */
    status: text("status").notNull().default("sent"),
    error: text("error"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("stock_bulletin_runs_slot_uq").on(t.slotKey),
    index("stock_bulletin_runs_created_idx").on(t.createdAt),
  ],
);

// Parcours commercial B2B unifié (#158/#159/#160/#162)
// Source de vérité additive : un dossier multi-lignes porte les offres
// versionnées, l'acceptation horodatée, la commande unique et l'exécution par
// ligne. Les tables historiques (quote_requests, customer_orders, orders) sont
// conservées et rattachées par `legacy_*` sans réécriture.
// ─────────────────────────────────────────────────────────────────────────────

export type CommercialFulfillmentPath = "stock" | "production" | "procurement";

export const commercialDossiers = pgTable(
  "commercial_dossiers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerCompany: text("customer_company"),
    customerPhone: text("customer_phone"),
    customerAddress: text("customer_address"),
    customerCountry: text("customer_country"),
    customerTaxId: text("customer_tax_id"),
    customerTaxOffice: text("customer_tax_office"),
    locale: text("locale").notNull().default("fr"),
    currency: text("currency").notNull().default("EUR"),
    /** open | offer_published | accepted | declined | revision_requested | ordered | closed */
    status: text("status").notNull().default("open"),
    customerMessage: text("customer_message"),
    internalNote: text("internal_note"),
    /** Origine historique du dossier, sans suppression de la table source. */
    legacyQuoteRequestId: uuid("legacy_quote_request_id"),
    legacyCustomerOrderId: uuid("legacy_customer_order_id"),
    legacyOrderId: uuid("legacy_order_id"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("commercial_dossiers_reference_uq").on(t.reference),
    index("commercial_dossiers_email_idx").on(t.customerEmail),
    index("commercial_dossiers_status_idx").on(t.status),
    index("commercial_dossiers_created_idx").on(t.createdAt),
    uniqueIndex("commercial_dossiers_legacy_quote_uq").on(t.legacyQuoteRequestId),
    uniqueIndex("commercial_dossiers_legacy_customer_order_uq").on(t.legacyCustomerOrderId),
  ],
);

/** État de lecture des notifications commerciales par compte client (#161). */
export const clientNotificationReads = pgTable(
  "client_notification_reads",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    notificationKey: text("notification_key").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.notificationKey] })],
);

export const commercialDossierLines = pgTable(
  "commercial_dossier_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dossierId: uuid("dossier_id")
      .notNull()
      .references(() => commercialDossiers.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    productCode: text("product_code").notNull(),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    /** Prix interne / de revient : jamais exposé au client. */
    internalUnitCost: numeric("internal_unit_cost", { precision: 14, scale: 2 }),
    fulfillmentPath: text("fulfillment_path").$type<CommercialFulfillmentPath>().notNull().default("stock"),
    promisedQuantity: integer("promised_quantity"),
    targetDate: date("target_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_dossier_lines_dossier_idx").on(t.dossierId),
    uniqueIndex("commercial_dossier_lines_pos_uq").on(t.dossierId, t.position),
  ],
);

export const commercialOffers = pgTable(
  "commercial_offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dossierId: uuid("dossier_id")
      .notNull()
      .references(() => commercialDossiers.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull().default(1),
    number: text("number").notNull(),
    /** draft | published | superseded | accepted | declined | expired */
    status: text("status").notNull().default("draft"),
    currency: text("currency").notNull().default("EUR"),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
    shippingAmount: numeric("shipping_amount", { precision: 14, scale: 2 }),
    taxAmount: numeric("tax_amount", { precision: 14, scale: 2 }),
    total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
    validUntil: date("valid_until"),
    customerMessage: text("customer_message"),
    internalNote: text("internal_note"),
    pdfBase64: text("pdf_base64"),
    requestCustomerMark: boolean("request_customer_mark").notNull().default(false),
    acceptedPdfBase64: text("accepted_pdf_base64"),
    tokenHash: text("token_hash"),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentTo: text("sent_to"),
    deliveryStatus: text("delivery_status"),
    deliveryDetail: text("delivery_detail"),
    messageId: text("message_id"),
    validatedBy: uuid("validated_by").references(() => users.id, { onDelete: "set null" }),
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    validationNote: text("validation_note"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedBy: text("accepted_by"),
    acceptedIp: text("accepted_ip"),
    declinedAt: timestamp("declined_at", { withTimezone: true }),
    declinedReason: text("declined_reason"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("commercial_offers_dossier_rev_uq").on(t.dossierId, t.revision),
    uniqueIndex("commercial_offers_number_uq").on(t.number),
    uniqueIndex("commercial_offers_token_uq").on(t.tokenHash),
    index("commercial_offers_dossier_idx").on(t.dossierId),
    index("commercial_offers_status_idx").on(t.status),
  ],
);

export const commercialOfferLines = pgTable(
  "commercial_offer_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => commercialOffers.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    productCode: text("product_code").notNull(),
    nsn: text("nsn"),
    partNumber: text("part_number"),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
    lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
    fulfillmentPath: text("fulfillment_path").$type<CommercialFulfillmentPath>().notNull().default("stock"),
    promisedQuantity: integer("promised_quantity"),
    targetDate: date("target_date"),
    /** Décision client sur la ligne : pending | accepted | declined. */
    decision: text("decision").notNull().default("pending"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionReason: text("decision_reason"),
  },
  (t) => [
    index("commercial_offer_lines_offer_idx").on(t.offerId),
    index("commercial_offer_lines_decision_idx").on(t.offerId, t.decision),
    uniqueIndex("commercial_offer_lines_pos_uq").on(t.offerId, t.position),
  ],
);

export const commercialOrders = pgTable(
  "commercial_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dossierId: uuid("dossier_id")
      .notNull()
      .references(() => commercialDossiers.id, { onDelete: "restrict" }),
    /** Offre acceptée : unique, garantit une seule commande par acceptation. */
    offerId: uuid("offer_id")
      .notNull()
      .references(() => commercialOffers.id, { onDelete: "restrict" }),
    reference: text("reference").notNull(),
    /** confirmed | in_progress | partially_shipped | shipped | delivered | cancelled */
    status: text("status").notNull().default("confirmed"),
    currency: text("currency").notNull().default("EUR"),
    total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
    /** Clé d'idempotence fournie par l'appelant (double clic / rejeu). */
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("commercial_orders_offer_uq").on(t.offerId),
    uniqueIndex("commercial_orders_reference_uq").on(t.reference),
    uniqueIndex("commercial_orders_idem_uq").on(t.idempotencyKey),
    index("commercial_orders_dossier_idx").on(t.dossierId),
    index("commercial_orders_status_idx").on(t.status),
  ],
);

export const commercialOrderLines = pgTable(
  "commercial_order_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => commercialOrders.id, { onDelete: "cascade" }),
    offerLineId: uuid("offer_line_id").references(() => commercialOfferLines.id, { onDelete: "set null" }),
    position: integer("position").notNull().default(0),
    productCode: text("product_code").notNull(),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
    fulfillmentPath: text("fulfillment_path").$type<CommercialFulfillmentPath>().notNull().default("stock"),
    /** pending | allocated | in_production | qc | ready | shipped | delivered | backorder */
    status: text("status").notNull().default("pending"),
    shippedQuantity: integer("shipped_quantity").notNull().default(0),
    deliveredQuantity: integer("delivered_quantity").notNull().default(0),
    targetDate: date("target_date"),
    actualDate: date("actual_date"),
    owner: text("owner"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_order_lines_order_idx").on(t.orderId),
    uniqueIndex("commercial_order_lines_pos_uq").on(t.orderId, t.position),
  ],
);

export const commercialOrderEvents = pgTable(
  "commercial_order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => commercialOrders.id, { onDelete: "cascade" }),
    lineId: uuid("line_id").references(() => commercialOrderLines.id, { onDelete: "set null" }),
    /** line_status | shipment | date_change | notification | order_status */
    type: text("type").notNull(),
    status: text("status"),
    note: text("note"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_order_events_order_idx").on(t.orderId),
    index("commercial_order_events_line_idx").on(t.lineId),
  ],
);

export const commercialShipments = pgTable(
  "commercial_shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => commercialOrders.id, { onDelete: "cascade" }),
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    /** proof | photo : référence de preuve de livraison. */
    proofReference: text("proof_reference"),
    /** prepared | in_transit | delivered | exception */
    status: text("status").notNull().default("prepared"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_shipments_order_idx").on(t.orderId),
    index("commercial_shipments_tracking_idx").on(t.trackingNumber),
  ],
);

/** Snapshot issued for a specific shipment. Never rebuild a sent PDF from live settings. */
export const commercialPackingLists = pgTable("commercial_packing_lists", {
  shipmentId: uuid("shipment_id").primaryKey().references(() => commercialShipments.id, { onDelete: "restrict" }),
  number: text("number").notNull().unique(),
  recipient: text("recipient").notNull(),
  locale: text("locale").notNull(),
  pdfBase64: text("pdf_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const commercialDateChanges = pgTable(
  "commercial_date_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => commercialOrders.id, { onDelete: "cascade" }),
    lineId: uuid("line_id").references(() => commercialOrderLines.id, { onDelete: "set null" }),
    previousDate: date("previous_date"),
    newDate: date("new_date"),
    reasonInternal: text("reason_internal"),
    customerMessage: text("customer_message"),
    locale: text("locale").notNull().default("fr"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("commercial_date_changes_order_idx").on(t.orderId)],
);

export const commercialNotifications = pgTable(
  "commercial_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dossierId: uuid("dossier_id").references(() => commercialDossiers.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => commercialOrders.id, { onDelete: "cascade" }),
    channel: text("channel").notNull().default("email"),
    recipient: text("recipient"),
    template: text("template").notNull(),
    locale: text("locale").notNull().default("fr"),
    /** sent | failed | skipped */
    status: text("status").notNull(),
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_notifications_dossier_idx").on(t.dossierId),
    index("commercial_notifications_order_idx").on(t.orderId),
  ],
);

/** Après-vente rattachée à la même ligne de commande (#85). */
export const commercialAfterSales = pgTable(
  "commercial_after_sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => commercialOrders.id, { onDelete: "cascade" }),
    lineId: uuid("line_id").references(() => commercialOrderLines.id, { onDelete: "set null" }),
    /** return | repair | warranty | complaint */
    kind: text("kind").notNull().default("return"),
    message: text("message"),
    attachmentReference: text("attachment_reference"),
    /** open | in_review | resolved | closed */
    status: text("status").notNull().default("open"),
    resolution: text("resolution"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_after_sales_order_idx").on(t.orderId),
    index("commercial_after_sales_line_idx").on(t.lineId),
    index("commercial_after_sales_status_idx").on(t.status),
  ],
);

/** Proforma : document commercial distinct de la facture fiscale (#81/#85). */
export const commercialProformas = pgTable(
  "commercial_proformas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => commercialOrders.id, { onDelete: "cascade" }),
    number: text("number").notNull(),
    currency: text("currency").notNull().default("EUR"),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
    shippingAmount: numeric("shipping_amount", { precision: 14, scale: 2 }),
    taxAmount: numeric("tax_amount", { precision: 14, scale: 2 }),
    total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
    deliveryTerms: text("delivery_terms"),
    validUntil: date("valid_until"),
    pdfBase64: text("pdf_base64"),
    issuedBy: uuid("issued_by").references(() => users.id, { onDelete: "set null" }),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("commercial_proformas_number_uq").on(t.number),
    index("commercial_proformas_order_idx").on(t.orderId),
  ],
);

/** Colis d'une expédition : plusieurs colis, quantités partielles, reliquat. */
export const commercialShipmentLines = pgTable(
  "commercial_shipment_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shipmentId: uuid("shipment_id")
      .notNull()
      .references(() => commercialShipments.id, { onDelete: "cascade" }),
    orderLineId: uuid("order_line_id")
      .notNull()
      .references(() => commercialOrderLines.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("commercial_shipment_lines_shipment_idx").on(t.shipmentId),
    index("commercial_shipment_lines_line_idx").on(t.orderLineId),
  ],
);

/** Supports PDF de l'espace communication, classés et recherchables par l'admin. */
export const communicationSupports = pgTable(
  "communication_supports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    category: text("category").notNull().default("Général"),
    filename: text("filename").notNull(),
    size: integer("size").notNull(),
    pdfBase64: text("pdf_base64").notNull(),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("communication_supports_category_idx").on(t.category),
    index("communication_supports_created_idx").on(t.createdAt),
  ],
);

// ── Programme partenaire distributeur (#165, lot P) ──────────────────────────
// Tables additives : réglages datés, propositions versionnées et historique.
// Aucune colonne de `users` ni d'`inventory_access` n'est touchée par le statut.

/** Réglages administrables du programme : seuil, période, approbation des avantages. */
export const distributorProgramSettings = pgTable(
  "distributor_program_settings",
  {
    id: integer("id").primaryKey().default(1),
    threshold: integer("threshold").notNull().default(3),
    periodDays: integer("period_days").notNull().default(365),
    benefitsApproved: boolean("benefits_approved").notNull().default(false),
    approvedRuleAt: timestamp("approved_rule_at", { withTimezone: true }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

/** Proposition de statut partenaire distributeur, versionnée et datée. */
export const distributorProposals = pgTable(
  "distributor_proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    customerEmail: text("customer_email").notNull(),
    zoneCode: text("zone_code").notNull(),
    zoneLabel: text("zone_label").notNull(),
    exclusive: boolean("exclusive").notNull().default(false),
    termsVersion: text("terms_version").notNull(),
    durationDays: integer("duration_days").notNull(),
    commitment: text("commitment").notNull(),
    benefits: jsonb("benefits").$type<Array<{ kind: string; label: string; discountPercent?: number | null }>>().notNull().default([]),
    /** proposed | accepted | declined | expired | revoked */
    state: text("state").notNull().default("proposed"),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    issuedBy: uuid("issued_by").references(() => users.id, { onDelete: "set null" }),
    validUntil: timestamp("valid_until", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
    decisionNote: text("decision_note"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: uuid("revoked_by").references(() => users.id, { onDelete: "set null" }),
    revokedReason: text("revoked_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("distributor_proposals_customer_idx").on(t.customerId),
    index("distributor_proposals_zone_idx").on(t.zoneCode),
    index("distributor_proposals_state_idx").on(t.state),
    uniqueIndex("distributor_proposals_zone_exclusive_norm_uq").on(sql`upper(btrim(${t.zoneCode}))`)
      .where(sql`${t.exclusive} AND ${t.state} = 'accepted'`),
    uniqueIndex("distributor_proposals_zone_exclusive_uq").on(t.zoneCode)
      .where(sql`${t.exclusive} AND ${t.state} = 'accepted'`),
  ],
);

/** Historique des transitions : émission, acceptation, refus, expiration, révocation. */
export const distributorProposalEvents = pgTable(
  "distributor_proposal_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => distributorProposals.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorRole: text("actor_role").notNull().default("admin"),
    termsVersion: text("terms_version").notNull(),
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("distributor_proposal_events_proposal_idx").on(t.proposalId),
    index("distributor_proposal_events_created_idx").on(t.createdAt),
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// Changement de sa propre adresse e-mail (lot DM).
//
// Table AJOUTÉE en fin de schéma : aucune colonne de `users` n'est touchée, le
// rôle et les liens fournisseur ne sont jamais modifiés par ce flux.
//
// `token_hash` est le SHA-256 du jeton : la base ne contient jamais le lien
// utilisable. `target_email` porte l'index unique global — deux demandes ne
// peuvent pas viser la même adresse en même temps, et une course entre deux
// comptes est arbitrée par Postgres (23505 → CONFLICT lisible).
// ─────────────────────────────────────────────────────────────────────────────
export const emailChangeRequests = pgTable(
  "email_change_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Adresse visée, normalisée (minuscules, sans espaces). */
    targetEmail: text("target_email").notNull(),
    previousEmail: text("previous_email"),
    confirmationId: uuid("confirmation_id"),
    /** SHA-256 du jeton de confirmation ; le jeton en clair n'est jamais stocké. */
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("email_change_requests_token_uq").on(t.tokenHash),
    uniqueIndex("email_change_pending_target_uq").on(t.targetEmail)
      .where(sql`${t.usedAt} IS NULL AND ${t.cancelledAt} IS NULL AND ${t.previousEmail} IS NOT NULL`),
    index("email_change_requests_user_idx").on(t.userId, t.createdAt.desc()),
  ],
);

/** Shared contact directory. Importing a contact never changes mailing consent. */
export const crmOrganizations = pgTable("crm_organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  customerId: uuid("customer_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  uniqueIndex("crm_organizations_name_uq").on(sql`lower(btrim(${t.name}))`),
  uniqueIndex("crm_organizations_customer_uq").on(t.customerId),
]);

export const crmDirectory = pgTable("crm_directory", {
  email: text("email").primaryKey(),
  name: text("name"),
  organizationId: uuid("organization_id").references(() => crmOrganizations.id, { onDelete: "set null" }),
  phones: jsonb("phones").$type<string[]>().notNull().default([]),
  whatsapps: jsonb("whatsapps").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("crm_directory_organization_idx").on(t.organizationId)]);
