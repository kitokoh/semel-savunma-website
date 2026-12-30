/**
 * Recette automatisée du lot P (#165) sur une base PostgreSQL 17 isolée.
 *
 * Le conteneur est jetable (tmpfs, aucun volume, port local aléatoire) : aucune
 * base de production, aucun compte réel, aucun secret. Le test est sauté
 * proprement si Docker n'est pas disponible, et se lance avec :
 *
 *   node node_modules/vitest/vitest.mjs run server/distributor-program.test.ts
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { describe, expect, it, vi } from "vitest";

const dockerAvailable = (() => {
  try {
    execFileSync("docker", ["version", "--format", "{{.Server.Version}}"], {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 20_000,
    });
    return true;
  } catch {
    return false;
  }
})();

const PUSH = vi.hoisted(() => ({ sendPushToUser: vi.fn(), sendPushToAdmins: vi.fn() }));
vi.mock("./services/fcm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./services/fcm")>();
  return {
    ...actual,
    sendPushToUser: PUSH.sendPushToUser,
    sendPushToAdmins: PUSH.sendPushToAdmins,
  };
});

const NAME = `semel-165-${randomBytes(8).toString("hex")}`;
const PASSWORD = randomBytes(24).toString("hex");

function docker(...args: string[]) {
  return execFileSync("docker", args, {
    env: { ...process.env, POSTGRES_PASSWORD: PASSWORD },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 180_000,
  }).trim();
}

function prepareMigrations() {
  const folder = join(mkdtempSync(join(tmpdir(), "semel-165-")), "drizzle", "migrations");
  mkdirSync(join(folder, "meta"), { recursive: true });
  const source = "drizzle/migrations";
  const journal = JSON.parse(readFileSync(join(source, "meta", "_journal.json"), "utf8"));
  writeFileSync(join(folder, "meta", "_journal.json"), JSON.stringify(journal));
  for (const entry of journal.entries) {
    writeFileSync(
      join(folder, `${entry.tag}.sql`),
      readFileSync(join(source, `${entry.tag}.sql`), "utf8").replaceAll("\r\n", "\n"),
      { flag: "wx" },
    );
  }
  return folder;
}

async function startDatabase() {
  let pool: pg.Pool | undefined;
  try {
    const id = docker(
      "run", "--rm", "--detach", "--name", NAME,
      "--tmpfs", "/var/lib/postgresql/data:rw,size=384m",
      "--publish", "127.0.0.1::5432",
      "--env", "POSTGRES_PASSWORD",
      "--env", "POSTGRES_DB=semel_qa",
      "postgres:17-alpine",
    );
    const address = docker("port", id, "5432/tcp");
    const port = Number(address.split(":")[1]);
    pool = new pg.Pool({
      host: "127.0.0.1", port, ssl: false, database: "semel_qa",
      user: "postgres", password: PASSWORD, max: 4, connectionTimeoutMillis: 3000,
    });
    for (let attempt = 1; ; attempt++) {
      try {
        docker("exec", id, "pg_isready", "--host=127.0.0.1", "--username=postgres", "--dbname=semel_qa");
        break;
      } catch {
        if (attempt >= 60) throw new Error("PostgreSQL 17 n'a pas démarré à temps.");
        await delay(500);
      }
    }
    return { id, port, pool };
  } catch (error) {
    // Also covers a timeout before docker run returns its identifier.
    try { docker("rm", "--force", NAME); } catch { /* already gone */ }
    await pool?.end();
    throw error;
  }
}

async function applyMigrations(pool: pg.Pool) {
  const folder = prepareMigrations();
  const journal = JSON.parse(readFileSync(join(folder, "meta", "_journal.json"), "utf8"));
  for (const entry of journal.entries) {
    const sql = readFileSync(join(folder, `${entry.tag}.sql`), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed) await pool.query(trimmed);
    }
  }
}

describe.skipIf(!dockerAvailable)("lot P — recette base isolée (#165)", () => {
  it("simule deux invitations pour une même zone et deux acceptations simultanées", async () => {
    const { id, port, pool } = await startDatabase();
    const previous = { url: process.env.DATABASE_URL, driver: process.env.DB_DRIVER, mail: process.env.VDS_MAIL_ENABLED };
    let service: typeof import("./services/distributor-program");
    let flow: typeof import("./services/commercial-flow");
    try {
      await applyMigrations(pool);
      process.env.DATABASE_URL = `postgres://postgres:${PASSWORD}@127.0.0.1:${port}/semel_qa`;
      process.env.DB_DRIVER = "tcp";
      process.env.VDS_MAIL_ENABLED = "false";
      // Import après DATABASE_URL : le pool est construit au chargement du module.
      vi.resetModules();
      PUSH.sendPushToUser.mockResolvedValue({ sent: 1, failed: 0, detail: null });
      PUSH.sendPushToAdmins.mockResolvedValue({ sent: 1, failed: 0, detail: null });
      service = await import("./services/distributor-program");
      flow = await import("./services/commercial-flow");

      expect(flow.pricingError([
        { productCode: "QA-165-A", unitPrice: "10.00" },
        { productCode: "QA-165-B", unitPrice: "0.00" },
        { productCode: "QA-165-C", unitPrice: "25.00" },
      ])).toContain("QA-165-B");
      expect(flow.pricingError([
        { productCode: "QA-165-A", unitPrice: "10.00" },
        { productCode: "QA-165-B", unitPrice: "25.00" },
      ])).toBeNull();

      const now = new Date().toISOString();
      const relativeDate = (days: number) => new Date(Date.parse(now) + days * 86_400_000).toISOString();
      const validity = relativeDate(22);
      const admin = randomUUID();
      const customerA = randomUUID();
      const customerB = randomUUID();
      const productId = randomUUID();
      await pool.query(
        `insert into users(id, email, name, role) values
           ($1, 'admin@example.invalid', 'Admin QA', 'admin'),
           ($2, 'client-a@example.invalid', 'Client A', 'user'),
           ($3, 'client-b@example.invalid', 'Client B', 'user')`,
        [admin, customerA, customerB],
      );
      await pool.query(
        `insert into products(id, code, category, platform, name_fr, name_tr, name_ar, active)
         values ($1, 'QA-165-P1', 'hydraulique', 'M113', 'Filtre QA 165', 'Filtre QA 165', 'Filtre QA 165', true)`,
        [productId],
      );

      const settings = await service.saveDistributorSettings({
        threshold: 3, periodDays: 365, actorId: admin, now,
      });
      expect(settings.ok).toBe(true);
      await service.saveDistributorSettings({ threshold: 3, periodDays: 365, benefitsApproved: true, actorId: admin, now });
      await service.saveDistributorSettings({ threshold: 3, periodDays: 365, benefitsApproved: true, actorId: admin, now: relativeDate(1) });
      const approval = await pool.query("select approved_rule_at from distributor_program_settings where id=1");
      expect(approval.rows[0].approved_rule_at.toISOString()).toBe(now);
      if (settings.ok) expect(settings.settings.threshold).toBe(3);

      const terms = {
        version: "2026.12",
        zone: { code: "TR-KONYA", label: "Konya, Türkiye", exclusive: true },
        startsAt: now,
        durationDays: 365,
        commitment: "Volume annuel minimal de 50 000 EUR",
        benefits: [{ kind: "response_priority" as const, label: "Réponse sous 24 h" }],
      };

      // ── Deux invitations pour une même zone ─────────────────────────────
      const first = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms,
        validUntil: validity,
        issuedBy: admin,
      });
      const second = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid",
        terms: { ...terms, version: "2026.12" },
        validUntil: validity,
        issuedBy: admin,
      });
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      if (!first.ok || !second.ok) return;
      expect(first.proposal?.state).toBe("proposed");
      expect(second.proposal?.state).toBe("proposed");

      // ── Deux acceptations simultanées sur la même zone ──────────────────
      const [a, b] = await Promise.all([
        service.acceptDistributorProposal({
          proposalId: first.proposal!.id, actorId: customerA, now,
          acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
        }),
        service.acceptDistributorProposal({
          proposalId: second.proposal!.id, actorId: customerB, now,
          acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
        }),
      ]);
      const accepted = [a, b].filter((result) => result.ok);
      const refused = [a, b].filter((result) => !result.ok);
      expect(accepted).toHaveLength(1);
      expect(refused).toHaveLength(1);
      expect(refused[0]).toEqual({ ok: false, error: "ZONE_ALREADY_RESERVED" });

      const [{ count: exclusiveCount }] = (await pool.query(
        `select count(*)::int as count from distributor_proposals
          where zone_code = 'TR-KONYA' and exclusive and state = 'accepted'`,
      )).rows;
      expect(exclusiveCount).toBe(1);

      const winner = accepted[0]!;
      const winnerCustomerId = winner.ok ? (winner.proposal as { customerId: string }).customerId : customerA;

      // ── Aucun droit admin ni stock pour le distributeur accepté ─────────
      const boundaries = await service.distributorAccountBoundaries(winnerCustomerId);
      expect(boundaries.isAdmin).toBe(false);
      expect(boundaries.hasStockAccess).toBe(false);
      const [{ count: stockCount }] = (await pool.query(
        "select count(*)::int as count from inventory_access where user_id in ($1, $2)",
        [customerA, customerB],
      )).rows;
      expect(stockCount).toBe(0);
      const [{ count: adminCount }] = (await pool.query(
        "select count(*)::int as count from users where id in ($1, $2) and role = 'admin'",
        [customerA, customerB],
      )).rows;
      expect(adminCount).toBe(0);

      const duplicate = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms: { ...terms, zone: { code: "TR-BURSA", label: "Bursa", exclusive: false } },
        validUntil: validity, issuedBy: admin,
      });
      if (!duplicate.ok || !duplicate.proposal) throw new Error("Missing proposal");
      const retryId = duplicate.proposal.id;
      const retryInput = {
        proposalId: retryId, actorId: customerA, now: new Date().toISOString(),
        acceptedVersion: terms.version, acceptedZoneCode: "TR-BURSA", acceptedDurationDays: 365,
      };
      PUSH.sendPushToUser.mockClear();
      PUSH.sendPushToAdmins.mockClear();
      const retryPair = await Promise.all([
        service.acceptDistributorProposal(retryInput), service.acceptDistributorProposal(retryInput),
      ]);
      expect(retryPair.filter(r => r.ok)).toHaveLength(1);
      expect((await service.listProposalHistory(retryId)).filter(e => e.action === "accepted")).toHaveLength(1);
      expect(PUSH.sendPushToUser).toHaveBeenCalledTimes(1);
      expect(PUSH.sendPushToAdmins).toHaveBeenCalledTimes(1);

      // ── Expiration : une proposition non décidée au-delà de sa validité ─
      const expiring = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms: { ...terms, zone: { code: "TR-ANKARA", label: "Ankara, Türkiye", exclusive: false } },
        validUntil: validity,
        issuedBy: admin,
      });
      expect(expiring.ok).toBe(true);
      if (!expiring.ok) return;
      const expired = await service.expireDistributorProposal({
        proposalId: expiring.proposal!.id, now: relativeDate(23),
      });
      expect(expired.ok).toBe(true);
      if (expired.ok) expect(expired.proposal?.state).toBe("expired");
      const lateAccept = await service.acceptDistributorProposal({
        proposalId: expiring.proposal!.id, actorId: customerA, now: relativeDate(23),
        acceptedVersion: "2026.12", acceptedZoneCode: "TR-ANKARA", acceptedDurationDays: 365,
      });
      expect(lateAccept).toEqual({ ok: false, error: "EXPIRED" });

      // ── Refus : le client décline, rien n'est réservé ───────────────────
      const declining = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid",
        terms: { ...terms, zone: { code: "TR-IZMIR", label: "Izmir, Türkiye", exclusive: true } },
        validUntil: validity,
        issuedBy: admin,
      });
      expect(declining.ok).toBe(true);
      if (!declining.ok) return;
      const declined = await service.declineDistributorProposal({
        proposalId: declining.proposal!.id, actorId: customerB, now, note: "Zone déjà couverte",
      });
      expect(declined.ok).toBe(true);
      if (declined.ok) expect(declined.proposal?.state).toBe("declined");
      const [{ count: izmirReserved }] = (await pool.query(
        `select count(*)::int as count from distributor_proposals
          where zone_code = 'TR-IZMIR' and state = 'accepted'`,
      )).rows;
      expect(izmirReserved).toBe(0);

      // ── Révocation : le statut retombe, l'historique reste ──────────────
      const revoked = await service.revokeDistributorProposal({
        proposalId: (winner.ok && winner.proposal ? winner.proposal.id : first.proposal!.id),
        actorId: admin, reason: "Fin de contrat", now,
      });
      expect(revoked.ok).toBe(true);
      if (revoked.ok) expect(revoked.proposal?.state).toBe("revoked");
      const [{ count: afterRevoke }] = (await pool.query(
        `select count(*)::int as count from distributor_proposals
          where zone_code = 'TR-KONYA' and exclusive and state = 'accepted'`,
      )).rows;
      expect(afterRevoke).toBe(0);
      const history = await service.listProposalHistory(winner.ok ? winner.proposal!.id : "");
      expect(history.map((row) => row.action)).toContain("issued");
      expect(history.map((row) => row.action)).toContain("accepted");

      // An expired zone must be reusable, keeping a single expiration event.
      const prior = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid", terms, validUntil: validity, issuedBy: admin,
      });
      if (!prior.ok || !prior.proposal) throw new Error("Missing prior proposal");
      const agreement = {
        acceptedVersion: terms.version, acceptedZoneCode: terms.zone.code, acceptedDurationDays: 365,
      };
      expect((await service.acceptDistributorProposal({
        ...agreement, proposalId: prior.proposal.id, actorId: customerA, now,
      })).ok).toBe(true);
      await pool.query("UPDATE distributor_proposals SET decided_at=$1 WHERE id=$2", [relativeDate(-365), prior.proposal.id]);
      const next = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid", terms, validUntil: validity, issuedBy: admin,
      });
      if (!next.ok || !next.proposal) throw new Error("Missing next proposal");
      expect((await service.acceptDistributorProposal({
        ...agreement, proposalId: next.proposal.id, actorId: customerB, now,
      })).ok).toBe(true);
      const notified = PUSH.sendPushToUser.mock.calls.length;
      await service.expireDistributorTerms(now);
      expect(PUSH.sendPushToUser).toHaveBeenCalledTimes(notified);
      expect((await service.listProposalHistory(prior.proposal.id)).filter(x => x.action === "expired")).toHaveLength(1);

      // ── Preuve : une demande de devis non validée ne donne aucun point ──
      const dossier = await flow.createCustomerDossier({
        customerId: customerA,
        customerName: "Client A",
        customerEmail: "client-a@example.invalid",
        locale: "fr",
        lines: [{ productId, quantity: 2 }],
      });
      expect(dossier.reference).toMatch(/^DOS-/);
      const before = await service.distributorProgress({ customerId: customerA, now });
      expect(before.deliveredCount).toBe(0);
      expect(before.eligible).toBe(false);

      // Une offre brouillon non acceptée ne compte pas davantage.
      const draft = await flow.saveOfferDraft({
        dossierId: dossier.id,
        lines: [{ productCode: "QA-165-P1", productName: "Filtre QA 165", quantity: 2, unitPrice: "10.00" }],
        actorId: admin,
      });
      expect(draft.ok).toBe(true);
      const afterDraft = await service.distributorProgress({ customerId: customerA, now });
      expect(afterDraft.deliveredCount).toBe(0);
      expect(afterDraft.eligible).toBe(false);

      // ── Trois commandes livrées = trois points ; le seuil est atteint ────
      // La commande naît d'une offre acceptée puis publiée, et n'est livrée
      // que sur preuve explicite (markShipmentDelivered).
      const { applyInventoryOperation } = await import("./db");
      const opening = await applyInventoryOperation({
        operationId: randomUUID(), productId, action: "opening", quantity: 3,
        reference: "RECETTE-165", note: "Stock initial de recette",
      }, admin);
      expect(opening).toMatchObject({ duplicate: false });
      const deliveredOrders: string[] = [];
      for (const customer of [
        { id: customerA, email: "client-a@example.invalid", name: "Client A" },
      ]) {
        for (let index = 0; index < 3; index++) {
          const request = await flow.createCustomerDossier({
            customerId: customer.id,
            customerName: customer.name,
            customerEmail: customer.email,
            locale: "fr",
            lines: [{ productId, quantity: 1 }],
          });
          const incomplete = await flow.saveOfferDraft({
            dossierId: request.id,
            lines: [{ productCode: "QA-165-P1", productName: "Filtre QA 165", quantity: 1, unitPrice: "0.00" }],
            validUntil: validity.slice(0,10),
            actorId: admin,
          });
          if (!incomplete.ok) throw new Error(`brouillon incomplet: ${incomplete.error}`);
          const blockedValidation = await flow.validateOffer({
            offerId: incomplete.offerId, actorId: admin, actorRole: "admin",
          });
          expect(blockedValidation.ok).toBe(false);
          if (blockedValidation.ok) throw new Error("Un devis sans prix ne peut pas être validé.");
          expect(blockedValidation.error).toMatch(/Prix unitaire manquant/);
          const blockedPublish = await flow.publishOfferValidated({
            offerId: incomplete.offerId, actorId: admin, validUntil: validity.slice(0,10),
          });
          expect(blockedPublish.ok).toBe(false);
          if (blockedPublish.ok) throw new Error("Un devis incomplet ne peut pas être publié.");
          expect(blockedPublish.error).toMatch(/doit être validée par un rôle habilité/);
          // The same draft remains editable. The completed revision may be
          // validated and published once every line has a positive unit price.
          const offer = await flow.saveOfferDraft({
            dossierId: request.id,
            lines: [{ productCode: "QA-165-P1", productName: "Filtre QA 165", quantity: 1, unitPrice: "10.00" }],
            validUntil: validity.slice(0,10),
            actorId: admin,
          });
          if (!offer.ok) throw new Error(`brouillon corrigé: ${offer.error}`);
          const validated = await flow.validateOffer({
            offerId: offer.offerId, actorId: admin, actorRole: "admin",
          });
          if (!validated.ok) throw new Error(`validation: ${validated.error}`);
          const published = await flow.publishOfferValidated({
            offerId: offer.offerId, actorId: admin, validUntil: validity.slice(0,10),
          });
          // Sans SMTP (VDS_MAIL_ENABLED=false) la publication aboutit mais
          // n'est pas « envoyée » : c'est le détail attendu, pas un échec.
          if (published.sent !== false) {
            throw new Error(`publication inattendue: ${JSON.stringify({ sent: published.sent, detail: published.detail })}`);
          }
          // Publication réellement envoyée au client dans cette base de test
          // (aucun SMTP : VDS_MAIL_ENABLED=false, le statut reste 'failed').
          await pool.query(
            "update commercial_offers set delivery_status = 'manual' where id = $1",
            [offer.offerId],
          );
          const acceptedOffer = await flow.acceptOfferForCustomer({
            offerId: offer.offerId, customerId: customer.id, email: customer.email, name: customer.name,
          });
          if (!acceptedOffer.ok) throw new Error(`acceptation: ${acceptedOffer.error}`);
          const orderId = acceptedOffer.order?.id;
          if (!orderId) throw new Error("commande non créée");
          deliveredOrders.push(orderId);
          // Une ligne sur stock doit être allouée (sortie de stock) avant
          // toute expédition : c'est l'étape du parcours unifié #159.
          const orderLines = (await pool.query(
            "select id from commercial_order_lines where order_id = $1 order by position",
            [orderId],
          )).rows as Array<{ id: string }>;
          for (const line of orderLines) {
            const allocated = await flow.allocateStockForLine({
              lineId: line.id, quantity: 1, actorId: admin,
            });
            if (!allocated.ok) throw new Error(`allocation: ${allocated.error}`);
          }
          const shipment = await flow.createShipment({
            orderId, actorId: admin, carrier: "QA",
          });
          if (!shipment.ok) throw new Error(`expédition: ${shipment.error}`);
          const delivered = await flow.markShipmentDelivered({
            shipmentId: shipment.shipment.id, actorId: admin, proofReference: `QA-POD-${index + 1}`,
          });
          if (!delivered.ok) throw new Error(`livraison: ${delivered.error}`);
        }
      }
      expect(deliveredOrders).toHaveLength(3);
      const [{ count: deliveredCount }] = (await pool.query(
        `select count(*)::int as count from commercial_orders
          where id = any($1::uuid[]) and status = 'delivered'`,
        [deliveredOrders],
      )).rows;
      expect(deliveredCount).toBe(3);

      const progress = await service.distributorProgress({ customerId: customerA, now: new Date().toISOString() });
      expect(progress.deliveredCount).toBe(3);
      expect(progress.remaining).toBe(0);
      expect(progress.eligible).toBe(true);
      expect(progress.activeBenefits).toEqual([]);
      expect(progress.exclusiveTerritory).toBeNull();

      // Le compte reste un simple client : aucun droit admin, aucun stock.
      const afterPurchase = await service.distributorAccountBoundaries(customerA);
      expect(afterPurchase.isAdmin).toBe(false);
      expect(afterPurchase.hasStockAccess).toBe(false);

      // ── Zone normalisée : « tr-konya » et « TR-KONYA » sont une seule zone
      // Une invitation saisie en minuscules avec espaces est enregistrée dans
      // la forme canonique ; sinon l'index unique partiel, qui porte sur la
      // chaîne brute, laisserait deux exclusivités actives coexister.
      const lower = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms: {
          ...terms,
          version: "2027.01",
          zone: { code: "  tr-bursa  ", label: "Bursa, Türkiye", exclusive: true },
        },
        validUntil: validity,
        issuedBy: admin,
      });
      expect(lower.ok).toBe(true);
      if (!lower.ok || !lower.proposal) throw new Error("invitation en minuscules non émise");
      expect(lower.proposal.terms.zone.code).toBe("TR-BURSA");
      const [stored] = (await pool.query(
        "select zone_code from distributor_proposals where id = $1", [lower.proposal.id],
      )).rows;
      expect(stored.zone_code).toBe("TR-BURSA");
      const lowerAccept = await service.acceptDistributorProposal({
        proposalId: lower.proposal.id, actorId: customerA, now,
        acceptedVersion: "2027.01", acceptedZoneCode: "tr-bursa", acceptedDurationDays: 365,
      });
      expect(lowerAccept.ok).toBe(true);
      // Le doublon concurrent en minuscules sur la même zone est refusé par
      // l'index unique : la zone est déjà réservée en forme canonique.
      const rival = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid",
        terms: { ...terms, version: "2027.01", zone: { code: "TR-BURSA", label: "Bursa", exclusive: true } },
        validUntil: validity, issuedBy: admin,
      });
      if (!rival.ok || !rival.proposal) throw new Error("invitation rivale non émise");
      expect(await service.acceptDistributorProposal({
        proposalId: rival.proposal.id, actorId: customerB, now,
        acceptedVersion: "2027.01", acceptedZoneCode: " TR-bursa ", acceptedDurationDays: 365,
      })).toEqual({ ok: false, error: "ZONE_ALREADY_RESERVED" });
      // Une zone voisine saisie dans une autre casse reste une autre zone.
      const otherZone = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid",
        terms: { ...terms, version: "2027.01", zone: { code: "tr-trabzon", label: "Trabzon", exclusive: true } },
        validUntil: validity, issuedBy: admin,
      });
      if (!otherZone.ok || !otherZone.proposal) throw new Error("zone voisine non émise");
      expect(otherZone.proposal.terms.zone.code).toBe("TR-TRABZON");
      expect((await service.acceptDistributorProposal({
        proposalId: otherZone.proposal.id, actorId: customerB, now,
        acceptedVersion: "2027.01", acceptedZoneCode: "TR-TRABZON", acceptedDurationDays: 365,
      })).ok).toBe(true);

      // ── Invitation d'un autre client : ni acceptation ni refus ───────────
      const foreign = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms: { ...terms, version: "2027.02", zone: { code: "TR-ANKARA", label: "Ankara", exclusive: false } },
        validUntil: validity, issuedBy: admin,
      });
      if (!foreign.ok || !foreign.proposal) throw new Error("invitation étrangère non émise");
      expect(await service.acceptDistributorProposal({
        proposalId: foreign.proposal.id, actorId: customerB, now,
        acceptedVersion: "2027.02", acceptedZoneCode: "TR-ANKARA", acceptedDurationDays: 365,
      })).toEqual({ ok: false, error: "FORBIDDEN" });
      expect(await service.declineDistributorProposal({
        proposalId: foreign.proposal.id, actorId: customerB, now,
      })).toEqual({ ok: false, error: "FORBIDDEN" });
      const [foreignState] = (await pool.query(
        "select state from distributor_proposals where id = $1", [foreign.proposal.id],
      )).rows;
      expect(foreignState.state).toBe("proposed");

      // ── Invitation expirée : refusée, et l'état est marqué « expired » ────
      const late = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms: { ...terms, version: "2027.03", zone: { code: "TR-ADANA", label: "Adana", exclusive: false } },
        validUntil: validity, issuedBy: admin,
      });
      if (!late.ok || !late.proposal) throw new Error("invitation tardive non émise");
      expect(await service.acceptDistributorProposal({
        proposalId: late.proposal.id, actorId: customerA, now: relativeDate(23),
        acceptedVersion: "2027.03", acceptedZoneCode: "TR-ADANA", acceptedDurationDays: 365,
      })).toEqual({ ok: false, error: "EXPIRED" });
      const [lateState] = (await pool.query(
        "select state from distributor_proposals where id = $1", [late.proposal.id],
      )).rows;
      expect(lateState.state).toBe("expired");

      // ── Invitation retirée : plus aucune acceptation possible ────────────
      const withdrawn = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid",
        terms: { ...terms, version: "2027.04", zone: { code: "TR-ANTALYA", label: "Antalya", exclusive: false } },
        validUntil: validity, issuedBy: admin,
      });
      if (!withdrawn.ok || !withdrawn.proposal) throw new Error("invitation retirée non émise");
      expect((await service.revokeDistributorProposal({
        proposalId: withdrawn.proposal.id, actorId: admin, reason: "Erreur de destinataire", now,
      })).ok).toBe(true);
      expect(await service.acceptDistributorProposal({
        proposalId: withdrawn.proposal.id, actorId: customerB, now,
        acceptedVersion: "2027.04", acceptedZoneCode: "TR-ANTALYA", acceptedDurationDays: 365,
      })).toEqual({ ok: false, error: "REVOKED" });
      expect(await service.declineDistributorProposal({
        proposalId: withdrawn.proposal.id, actorId: customerB, now,
      })).toEqual({ ok: false, error: "REVOKED" });

      // ── Révocation d'un accord accepté : le droit retombe, rien n'est
      //    accordé après coup, et la zone redevient réservable.
      expect((await service.revokeDistributorProposal({
        proposalId: lower.proposal.id, actorId: admin, reason: "Fin de contrat", now,
      })).ok).toBe(true);
      const [{ count: bursaActive }] = (await pool.query(
        `select count(*)::int as count from distributor_proposals
          where zone_code = 'TR-BURSA' and exclusive and state = 'accepted'`,
      )).rows;
      expect(bursaActive).toBe(0);
      const bursaAgain = await service.issueDistributorProposal({
        customerEmail: "client-b@example.invalid",
        terms: { ...terms, version: "2027.05", zone: { code: "tr-bursa", label: "Bursa", exclusive: true } },
        validUntil: validity, issuedBy: admin,
      });
      if (!bursaAgain.ok || !bursaAgain.proposal) throw new Error("zone libérée non réémise");
      expect((await service.acceptDistributorProposal({
        proposalId: bursaAgain.proposal.id, actorId: customerB, now,
        acceptedVersion: "2027.05", acceptedZoneCode: "TR-BURSA", acceptedDurationDays: 365,
      })).ok).toBe(true);

      // ── Le statut et la remise ne précèdent pas l'accord ─────────────────
      // Avant toute acceptation sur cette zone, le client n'a ni avantage ni
      // territoire exclusif, et la progression ne fabrique aucune remise.
      const beforeAgreement = await service.distributorProgress({ customerId: customerA, now });
      expect(beforeAgreement.activeBenefits).toEqual([]);
      expect(beforeAgreement.exclusiveTerritory).toBeNull();
      // Une remise non approuvée par une règle datée ne peut pas être émise.
      // La règle est retirée (bénéfices désapprouvés) avant l'essai : l'approbation
      // posée en tête de recette ne doit pas masquer le refus.
      const revokedRule = await service.saveDistributorSettings({
        threshold: 3, periodDays: 365, benefitsApproved: false, actorId: admin, now,
      });
      expect(revokedRule.ok).toBe(true);
      const discountRefused = await service.issueDistributorProposal({
        customerEmail: "client-a@example.invalid",
        terms: {
          ...terms, version: "2027.06", zone: { code: "TR-MERSIN", label: "Mersin", exclusive: false },
          benefits: [{ kind: "offer_discount", label: "Remise distributeur", discountPercent: 5 }],
        },
        validUntil: validity, issuedBy: admin,
      });
      expect(discountRefused).toEqual({ ok: false, error: "BENEFIT_NOT_APPROVED" });
      // Aucune remise n'a été écrite sur le catalogue par les acceptations.
      const [productAfter] = (await pool.query(
        "select code from products where id = $1", [productId],
      )).rows;
      expect(productAfter.code).toBe("QA-165-P1");
      // Une invitation acceptée n'ouvre toujours aucun droit admin ni stock.
      const acceptedBoundaries = await service.distributorAccountBoundaries(customerB);
      expect(acceptedBoundaries.isAdmin).toBe(false);
      expect(acceptedBoundaries.hasStockAccess).toBe(false);

      // ── Migration 0137 : la base refuse elle-même une zone non canonique
      //    et un doublon d'exclusivité écrit dans une autre graphie.
      const [{ indexdef }] = (await pool.query(
        `select indexdef from pg_indexes
          where tablename = 'distributor_proposals'
            and indexname = 'distributor_proposals_zone_exclusive_norm_uq'`,
      )).rows;
      expect(indexdef).toContain("upper(btrim(");
      const [{ count: legacyIndex }] = (await pool.query(
        `select count(*)::int as count from pg_indexes
          where tablename = 'distributor_proposals'
            and indexname = 'distributor_proposals_zone_exclusive_uq'`,
      )).rows;
      expect(legacyIndex).toBe(0);
      await expect(pool.query(
        `update distributor_proposals set zone_code = 'tr-bursa' where id = $1`,
        [lower.proposal.id],
      )).rejects.toThrow(/distributor_proposals_zone_code_canonical_ck/);
      // Écriture directe d'une exclusivité concurrente sur la même zone
      // normalisée : l'index refuse, même si le service est contourné.
      const rivalRaw = randomUUID();
      await expect(pool.query(
        `insert into distributor_proposals
           (id, customer_id, customer_email, zone_code, zone_label, exclusive,
            terms_version, duration_days, commitment, state, valid_until)
         values ($1, $2, 'client-b@example.invalid', ' TR-BURSA ', 'Bursa', true,
                 '2027.07', 365, 'test', 'accepted', now())`,
        [rivalRaw, customerB],
      )).rejects.toThrow(/distributor_proposals_zone_code_canonical_ck/);
    } finally {
      try { await pool.end(); } finally {
        try { docker("rm", "--force", id); } catch { /* conteneur déjà supprimé */ }
      }
      if (previous.url === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous.url;
      if (previous.driver === undefined) delete process.env.DB_DRIVER; else process.env.DB_DRIVER = previous.driver;
      if (previous.mail === undefined) delete process.env.VDS_MAIL_ENABLED; else process.env.VDS_MAIL_ENABLED = previous.mail;
    }
  }, 540_000);
});
