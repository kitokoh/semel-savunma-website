#!/usr/bin/env node
/**
 * Comptes de démonstration — reproductibles, sans mot de passe dans le dépôt.
 *
 *   bun run db:seed-test
 *
 * Chaque mot de passe vient d'une variable d'environnement ; s'il est absent,
 * un mot de passe aléatoire est généré et affiché UNE SEULE FOIS dans le
 * terminal. Il n'est jamais écrit dans un fichier ni dans git.
 *
 *   TEST_ADMIN_PASSWORD     (défaut : généré)
 *   TEST_CLIENT_PASSWORD    (défaut : généré)
 *   TEST_ADMIN_EMAIL        (défaut : admin@semelsavunma.com)
 *   TEST_CLIENT_EMAIL       (défaut : client@semelsavunma.com)
 *   TEST_CLIENT2_EMAIL      (défaut : client2@semelsavunma.com)
 *
 * Le script est idempotent : les comptes existants sont mis à jour (rôle,
 * mot de passe lorsque fourni), la commande et le devis de démonstration ne
 * sont créés qu'une fois.
 */
import "dotenv/config";
import pg from "pg";
import { hash } from "bcryptjs";
import { randomBytes } from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL manquant : démarrez la base locale (docker compose up -d) puis relancez.");
  process.exit(1);
}

/** Mot de passe lisible, ≥ 12 caractères, sans caractère ambigu. */
function generatePassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(15);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `${out.slice(0, 10)}-${out.slice(10)}!7`;
}

const accounts = [
  {
    email: (process.env.TEST_ADMIN_EMAIL ?? "admin@semelsavunma.com").toLowerCase(),
    name: "Administrateur Semel",
    role: "admin",
    password: process.env.TEST_ADMIN_PASSWORD,
  },
  {
    email: (process.env.TEST_CLIENT_EMAIL ?? "client@semelsavunma.com").toLowerCase(),
    name: "Client Test",
    role: "user",
    password: process.env.TEST_CLIENT_PASSWORD,
    demo: true,
  },
  {
    email: (process.env.TEST_CLIENT2_EMAIL ?? "client2@semelsavunma.com").toLowerCase(),
    name: "Client Test 2",
    role: "user",
    password: process.env.TEST_CLIENT_PASSWORD,
  },
];

const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();

const report = [];

for (const account of accounts) {
  const { rows: existing } = await client.query("SELECT id FROM users WHERE email = $1", [account.email]);
  const password = account.password || (existing.length === 0 ? generatePassword() : null);
  const passwordHash = password ? await hash(password, 10) : null;

  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = COALESCE(EXCLUDED.password_hash, users.password_hash),
       name = EXCLUDED.name,
       role = EXCLUDED.role
     RETURNING id, email, role`,
    [account.email, passwordHash, account.name, account.role],
  );

  report.push({ email: rows[0].email, role: rows[0].role, password: password ?? "(inchangé)" });

  if (account.demo) {
    const { rows: products } = await client.query(
      "SELECT id, code, name_fr FROM products WHERE active ORDER BY sort_order, code LIMIT 2",
    );
    const { rows: existingOrder } = await client.query("SELECT id FROM orders WHERE user_id = $1 LIMIT 1", [rows[0].id]);

    if (products.length === 2 && existingOrder.length === 0) {
      const orderId = crypto.randomUUID();
      const reference = `SS-${new Date().getFullYear()}-9${String(Math.floor(Math.random() * 900) + 100)}`;
      await client.query(
        `INSERT INTO orders (id, user_id, reference, status, customer_note)
         VALUES ($1, $2, $3, 'production', $4)`,
        [orderId, rows[0].id, reference, "Commande de démonstration pour les tests."],
      );
      for (const [i, p] of products.entries()) {
        await client.query(
          "INSERT INTO order_items (order_id, product_id, product_code, product_name, quantity) VALUES ($1,$2,$3,$4,$5)",
          [orderId, p.id, p.code, p.name_fr, i + 1],
        );
      }
      for (const [i, status] of ["submitted", "review", "production"].entries()) {
        await client.query(
          `INSERT INTO order_events (order_id, status, note, created_at)
           VALUES ($1, $2, $3, now() - ($4 || ' days')::interval)`,
          [orderId, status, status === "production" ? "En cours de production." : null, 3 - i],
        );
      }
      console.log(`commande de démonstration ${reference} créée`);
    }

    const { rows: quote } = await client.query("SELECT id FROM quote_requests WHERE email = $1 LIMIT 1", [account.email]);
    if (quote.length === 0) {
      await client.query(
        `INSERT INTO quote_requests (full_name, company, email, phone, country, product_code, quantity, message, locale, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'fr','read')`,
        [
          "Client Test",
          "Société de test",
          account.email,
          "+90 532 345 18 74",
          "TR",
          products[0]?.code ?? null,
          "5",
          "Demande de devis de démonstration pour tester l'administration.",
        ],
      );
      console.log("devis de démonstration créé");
    }
  }
}

await client.end();

console.log("\nComptes de test (base locale) :");
console.table(report);
console.log(
  "Les mots de passe affichés ne sont pas enregistrés : notez-les maintenant, " +
    "ou fixez TEST_ADMIN_PASSWORD / TEST_CLIENT_PASSWORD puis relancez le script.",
);
