import { pgTable, uuid, text, timestamp, index, bigint, integer, boolean, uniqueIndex } from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below (DESIGN §5.1).
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
// BUSINESS TABLES — MES Savunma
// ─────────────────────────────────────────────────────────────────────────────

/** Catalogue de références. Contenu trilingue (FR / TR / AR). */
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(), // 5945-00-768-7083
    nsn: text("nsn"), // 2530-01-412-7788
    category: text("category").notNull(), // hydraulique | mecanique | electromecanique | transmission | structure
    platform: text("platform").notNull(), // M113 A2 / A3
    material: text("material"),
    nameFr: text("name_fr").notNull(),
    nameTr: text("name_tr").notNull(),
    nameAr: text("name_ar").notNull(),
    specFr: text("spec_fr"),
    specTr: text("spec_tr"),
    specAr: text("spec_ar"),
    imageKey: text("image_key"), // /images/xxx.jpg
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("products_code_uq").on(t.code),
    index("products_category_idx").on(t.category),
    index("products_active_idx").on(t.active),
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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("quotes_created_idx").on(t.createdAt),
    index("quotes_status_idx").on(t.status),
    index("quotes_email_idx").on(t.email),
  ],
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
