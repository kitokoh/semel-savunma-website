// Recette Y · Consentement et journal des connexions · #181 · P1.
//
// Objet : prouver, sur comptes et IP fictifs uniquement, qu'un refus ou un
// retrait du consentement coupe les événements facultatifs, que le journal de
// sécurité (login_security_events) reste séparé du journal d'audit générique
// et réservé aux rôles autorisés, et que ni jeton ni contenu de message n'y
// entre.
//
// Aucune base réelle, aucun journal réel, aucun compte réel, aucun envoi :
// la base est simulée (vi.mock("./_core/db")), les sessions sont fictives et
// les adresses viennent des plages de documentation RFC 5737 / RFC 3849.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PgDialect } from "drizzle-orm/pg-core";
import { loginSecurityEvents } from "../drizzle/schema";

const db = vi.hoisted(() => ({
  insert: vi.fn(),
  values: vi.fn(),
  select: vi.fn(),
  selectFrom: vi.fn(),
  selectWhere: vi.fn(),
  selectOrderBy: vi.fn(),
  selectLimit: vi.fn(),
  selectOffset: vi.fn(),
  rows: [] as unknown[],
}));

vi.mock("./_core/db", () => ({
  db: { insert: db.insert, select: db.select },
}));

vi.mock("./client-push-storage", () => ({
  enqueue: vi.fn(), cancel: vi.fn(), scheduled: vi.fn(), takeNext: vi.fn(),
  activeProduct: vi.fn(), inbox: vi.fn(), acknowledge: vi.fn(), claim: vi.fn(),
  audience: vi.fn(), finish: vi.fn(), history: vi.fn(), devices: vi.fn(),
  subscribe: vi.fn(), subscribed: vi.fn(),
  marketingConsent: vi.fn(), setMarketingConsent: vi.fn(),
}));

vi.mock("./services/fcm", () => ({ sendPushToUser: vi.fn() }));

import * as store from "./client-push-storage";
import * as fcm from "./services/fcm";
import { clientPushRouter } from "./client-push";
import {
  agentFamily, loginSecurityAuditRouter, recordPasswordLogin, retainedWindow,
} from "./login-security-audit";
import { userActivityRouter } from "./user-activity";
import {
  CONSENT_MAX_AGE_SECONDS, CONSENT_VERSION, consentCookieHeader, createConsent, readConsentFromCookie,
} from "../client/src/lib/cookieConsent";
import { updateAudienceMeasurement } from "../client/src/components/audienceMeasurement";
import { normalizeActivityIp, USER_ACTIVITY_EVENTS } from "../shared/userActivity";

// ── Identités fictives (aucune personne réelle) ──────────────────────────────
const superAdminId = "11111111-1111-4111-8111-111111111111";
const ordinaryAdminId = "22222222-2222-4222-8222-222222222222";
const clientId = "33333333-3333-4333-8333-333333333333";
const otherClientId = "44444444-4444-4444-8444-444444444444";
const IP_A = "198.51.100.7";
const IP_B = "203.0.113.9";
const PROXY_PEER = "192.0.2.2";

const session = (id: string, role: "user" | "admin") => ({ id, role, email: "fixture@example.invalid", name: null, locale: "fr" });
const now = 1_800_000_000_000;

function queryResult(rows: unknown[]) {
  db.rows = rows;
  return rows;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", superAdminId);
  db.insert.mockImplementation(() => ({ values: db.values }));
  db.values.mockResolvedValue(undefined);
  db.rows = [];
  db.select.mockImplementation(() => ({ from: db.selectFrom }));
  db.selectFrom.mockImplementation(() => ({ where: db.selectWhere }));
  db.selectWhere.mockImplementation(() => ({ orderBy: db.selectOrderBy }));
  // Une chaîne Drizzle : `limit()` renvoie un objet « thenable » qui résout les
  // lignes fictives, et qui porte aussi `offset()` (pagination du journal de
  // sécurité).
  db.selectOrderBy.mockImplementation(() => ({
    limit: (count: number) => {
      db.selectLimit(count);
      const pending = Promise.resolve(db.rows.slice(0, count));
      return Object.assign(pending, {
        offset: (value: number) => { db.selectOffset(value); return pending; },
      });
    },
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// ── 1. Refus et retrait du consentement : les événements facultatifs tombent ──
describe("Y #181 — refus et retrait du consentement (preuve cookie, version 3)", () => {
  it("un refus explicite reste une preuve valide, mais aucun choix facultatif n'est accordé", () => {
    const refused = createConsent({ analytics: false, marketing: false }, now);
    expect(refused).toEqual({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: now });
    const header = consentCookieHeader(refused, true);
    const parsed = readConsentFromCookie("app_session=keep; " + header.split(";")[0], now);
    expect(parsed).toEqual(refused);
    expect(parsed?.analytics).toBe(false);
    expect(parsed?.marketing).toBe(false);
  });

  it("un retrait (accepté puis refusé) remplace la preuve : la dernière valeur l'emporte", () => {
    const granted = consentCookieHeader(createConsent({ analytics: true, marketing: true }, now), true);
    const withdrawn = consentCookieHeader(createConsent({ analytics: false, marketing: false }, now + 1_000), true);
    // Le navigateur réécrit le même cookie : une seule valeur subsiste.
    expect(readConsentFromCookie(granted.split(";")[0], now + 1_000)?.analytics).toBe(true);
    const after = readConsentFromCookie(withdrawn.split(";")[0], now + 1_000);
    expect(after?.analytics).toBe(false);
    expect(after?.marketing).toBe(false);
  });

  it("une preuve expirée ou d'une version antérieure ne vaut pas consentement", () => {
    const stale = createConsent({ analytics: true, marketing: true }, now - CONSENT_MAX_AGE_SECONDS * 1000);
    const raw = consentCookieHeader(stale, true).split(";")[0];
    expect(readConsentFromCookie(raw, now)).toBeNull();
    const oldVersion = { ...createConsent({ analytics: true, marketing: true }, now), version: CONSENT_VERSION - 1 };
    const oldRaw = "semel_cookie_consent=" + encodeURIComponent(JSON.stringify(oldVersion));
    expect(readConsentFromCookie(oldRaw, now)).toBeNull();
  });

  it("la mesure d'audience externe reste coupée sans consentement, avec ou sans acceptation, et aucun script n'est injecté", () => {
    const appended = vi.fn();
    const created = vi.fn();
    const cookies: string[] = [];
    const browser = { dataLayer: [] as unknown[], location: { hostname: "semelsavunma.com" } };
    vi.stubGlobal("window", browser);
    vi.stubGlobal("document", {
      get cookie() { return "_ga=old; app_session_app=keep; _ga_CW04C11105=fixture"; },
      set cookie(value: string) { cookies.push(value); },
      createElement: created, head: { appendChild: appended },
    });
    const page = { origin: "https://semelsavunma.com", pathname: "/fr/iletisim" };
    for (const allowed of [false, false, true, false]) updateAudienceMeasurement(allowed, page);
    expect(appended).not.toHaveBeenCalled();
    expect(created).not.toHaveBeenCalled();
    expect(browser.dataLayer).toHaveLength(0);
    expect(cookies).toContain("_ga=; Path=/; Max-Age=0");
    expect(cookies.join(" ")).not.toContain("app_session_app");
  });
});

// ── 2. Consentement marketing push : explicite, révocable, sans événement résiduel ──
describe("Y #181 — consentement marketing push (#141) sur comptes fictifs", () => {
  const caller = (id: string, role: "user" | "admin") => clientPushRouter.createCaller({ user: { id, role } } as never);

  it("un client ne peut ni écrire pour autrui ni forcer l'audience : le consentement est lié à son compte", async () => {
    await caller(clientId, "user").setMarketingConsent(true);
    expect(store.setMarketingConsent).toHaveBeenCalledWith(clientId, true);
    await caller(clientId, "user").setMarketingConsent(false);
    expect(store.setMarketingConsent).toHaveBeenLastCalledWith(clientId, false);
    // L'audience commerciale reste réservée au super-administrateur, même avec consentement.
    for (const role of ["admin", "user"] as const) {
      await expect(caller(ordinaryAdminId, role).audience("fixture")).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller(clientId, role).audience("fixture")).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(store.audience).not.toHaveBeenCalled();
  });

  it("après retrait, la file d'envoi reclame l'audience et n'atteint aucun appareil", async () => {
    vi.mocked(store.takeNext).mockResolvedValueOnce({
      id: "a6f0567a-8799-49f6-b9e0-1aa0f571822f", recipient: clientId, title: "Fixture", body: "Fixture",
      productCode: null, author: superAdminId, scheduledAt: new Date(), status: "pending",
      campaignId: "a6f0567a-8799-49f6-b9e0-1aa0f571822f", accepted: 0, failed: 0,
      receivedAt: null, openedAt: null, createdAt: new Date(),
    } as never);
    vi.mocked(store.audience).mockResolvedValue([]); // retrait : l'audience ne contient plus le compte
    const { runPushQueue } = await import("./client-push");
    await runPushQueue();
    expect(store.audience).toHaveBeenCalledWith({ id: clientId });
    expect(store.finish).toHaveBeenCalledWith("a6f0567a-8799-49f6-b9e0-1aa0f571822f", "ineligible", 0, 0);
    expect(fcm.sendPushToUser).not.toHaveBeenCalled();
  });

  it("le journal d'audit générique exclut les événements d'authentification (séparation des journaux)", () => {
    const source = readFileSync("server/db.ts", "utf8");
    expect(source).toMatch(/listAudit\(limit = 200\)/);
    expect(source).toMatch(/where\(sql`\$\{auditLog\.entity\} <> 'auth'`\)/);
    // Le journal d'activité, lui, ne lit que l'entité `auth`.
    expect(source).toMatch(/const AUTH_ACTIVITY_ENTITY = "auth"/);
  });
});

// ── 3. Journal de sécurité : séparé, réservé, sans jeton ni contenu ──────────
describe("Y #181 — journal de sécurité login_security_events : rôle, séparation, minimisation", () => {
  it("sélectionne uniquement les colonnes autorisées et filtre sur un compte et une fenêtre bornée", async () => {
    const at = new Date("2026-12-28T07:00:00.000Z");
    vi.useFakeTimers({ now: at });
    try {
      queryResult(Array.from({ length: 51 }, (_, i) => ({
        id: `fixture-${i}`, occurredAt: at, method: "password", agentFamily: "Chrome", trustedIp: null,
      })));
      const caller = loginSecurityAuditRouter.createCaller({ user: session(superAdminId, "admin"), c: { header: vi.fn() } } as never);
      const result = await caller.list({ userId: clientId, from: "2020-01-01T00:00:00.000Z", until: "2030-01-01T00:00:00.000Z" });
      expect(db.select).toHaveBeenCalledExactlyOnceWith({
        id: loginSecurityEvents.id, occurredAt: loginSecurityEvents.occurredAt,
        method: loginSecurityEvents.method, agentFamily: loginSecurityEvents.agentFamily,
        trustedIp: loginSecurityEvents.trustedIp,
      });
      const [restriction] = db.selectWhere.mock.calls[0] as [Parameters<PgDialect["sqlToQuery"]>[0]];
      const query = new PgDialect().sqlToQuery(restriction);
      expect(query.sql).toBe('("login_security_events"."user_id" = $1 and "login_security_events"."occurred_at" >= $2 and "login_security_events"."occurred_at" < $3)');
      expect(query.params).toEqual([clientId, "2026-11-28T07:00:00.000Z", at.toISOString()]);
      expect(db.selectLimit).toHaveBeenCalledWith(51);
      expect(result).toEqual({ rows: expect.any(Array), nextOffset: 50 });
      expect(result.rows).toHaveLength(50);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuse anonyme, client, admin ordinaire et autre super-admin, avant toute lecture", async () => {
    for (const user of [null, session(clientId, "user"), session(ordinaryAdminId, "admin"), session(otherClientId, "admin")]) {
      const caller = loginSecurityAuditRouter.createCaller({ user } as never);
      await expect(caller.list({ userId: clientId })).rejects.toMatchObject({ code: user ? "FORBIDDEN" : "UNAUTHORIZED" });
    }
    expect(db.select).not.toHaveBeenCalled();
  });

  it("le super-admin lit, mais la révocation de son rôle ou de son identifiant coupe l'accès à la requête suivante", async () => {
    vi.stubEnv("SUPER_ADMIN_ID", superAdminId);
    const caller = loginSecurityAuditRouter.createCaller({ user: session(superAdminId, "admin"), c: { header: vi.fn() } } as never);
    await expect(caller.list({ userId: clientId })).resolves.toEqual({ rows: [], nextOffset: null });
    expect(db.select).toHaveBeenCalledTimes(1);

    // Révocation du rôle : la session suivante n'est plus admin.
    const demoted = loginSecurityAuditRouter.createCaller({ user: session(superAdminId, "user") } as never);
    await expect(demoted.list({ userId: clientId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // Changement de super-admin configuré : l'ancien identifiant n'est plus autorisé.
    vi.stubEnv("SUPER_ADMIN_ID", ordinaryAdminId);
    const stale = loginSecurityAuditRouter.createCaller({ user: session(superAdminId, "admin") } as never);
    await expect(stale.list({ userId: clientId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it("n'écrit que méthode, famille de navigateur et IP de proxy explicite : jamais jeton ni contenu de message", async () => {
    const old = process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER;
    process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER = PROXY_PEER;
    try {
      await recordPasswordLogin(clientId, {
        env: { incoming: { socket: { remoteAddress: PROXY_PEER, remoteFamily: "IPv4" } } },
        req: { header: (name: string) => name === "x-forwarded-for" ? IP_A : "Chrome/100 token-secret-synthetic" },
      } as never);
      const written = db.values.mock.calls.at(-1)?.[0] as Record<string, unknown>;
      expect(Object.keys(written).sort()).toEqual(["agentFamily", "method", "trustedIp", "userId"]);
      expect(written).toEqual({ userId: clientId, method: "password", agentFamily: "Chrome", trustedIp: IP_A });
      const serialized = JSON.stringify(written);
      expect(serialized).not.toContain("token-secret");
      expect(serialized).not.toContain("synthetic-private");
    } finally {
      if (old === undefined) delete process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER;
      else process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER = old;
    }
  });

  it("une famille de navigateur arbitraire, un en-tête forgé ou une chaîne d'IP ne sont pas conservés", () => {
    expect(agentFamily("Chrome/100 token-secret")).toBe("Chrome");
    expect(agentFamily("Bearer eyJfixture.synthetic.token")).toBe("Other");
    expect(agentFamily("Chrome/" + "a".repeat(600))).toBe("Other");
    // L'IP de transfert n'est retenue que si le pair socket est exactement le proxy configuré.
    const forged = recordPasswordLogin(clientId, {
      env: { incoming: { socket: { remoteAddress: "192.0.2.3", remoteFamily: "IPv4" } } },
      req: { header: (name: string) => name === "x-forwarded-for" ? IP_B : "Other" },
    } as never);
    return forged.then(() => {
      const written = db.values.mock.calls.at(-1)?.[0] as Record<string, unknown>;
      expect(written).toEqual({ userId: clientId, method: "password", agentFamily: "Other", trustedIp: null });
    });
  });

  it("la fenêtre de rétention est bornée aux 30 derniers jours et jamais au futur", () => {
    const at = new Date("2026-12-26T12:00:00Z");
    expect(retainedWindow(at, "2020-01-01T00:00:00Z", "2030-01-01T00:00:00Z")).toEqual({
      from: new Date("2026-11-26T12:00:00Z"), until: at,
    });
  });

  it("le journal d'activité (audit_log entité auth) n'accepte que les événements d'authentification connus", () => {
    expect(USER_ACTIVITY_EVENTS).toEqual(["login", "loginFailed", "logout", "passwordChanged", "passwordReset", "roleChanged"]);
    expect(normalizeActivityIp(IP_A + ", 10.0.0.1")).toBe(IP_A);
    expect(normalizeActivityIp("Bearer eyJfixture")).toBeNull();
  });
});

// ── 4. Journal d'activité : rôles autorisés et portée ────────────────────────
describe("Y #181 — journal d'activité : rôles autorisés et portée par compte", () => {
  const caller = (user: null | { id: string; role: string }) => userActivityRouter.createCaller({ user } as never);

  it("anonyme et client sont refusés ; l'admin ordinaire ne voit que ses propres événements", async () => {
    await expect(caller(null).journal()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller({ id: clientId, role: "user" }).journal()).rejects.toMatchObject({ code: "FORBIDDEN" });

    const ordinary = caller({ id: ordinaryAdminId, role: "admin" });
    await expect(ordinary.journal({ userId: clientId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // Aucune lecture n'a eu lieu pour la tentative sur un autre compte.
    expect(db.select).not.toHaveBeenCalled();
    const own = await ordinary.journal({ event: "login" });
    expect(own).toEqual({ scope: "self", retentionDays: 90, rows: [], nextCursor: null });
    // La requête ne porte jamais l'identifiant d'un autre compte.
    const [ownRestriction] = db.selectWhere.mock.calls.at(-1) as [Parameters<PgDialect["sqlToQuery"]>[0]];
    const ownQuery = new PgDialect().sqlToQuery(ownRestriction);
    expect(ownQuery.params).toContain(ordinaryAdminId);
    expect(ownQuery.params).not.toContain(clientId);
  });

  it("le super-admin voit tous les comptes et peut filtrer par utilisateur ou par événement", async () => {
    const api = caller({ id: superAdminId, role: "admin" });
    const all = await api.journal();
    expect(all.scope).toBe("all");
    expect(all.retentionDays).toBe(90);
    expect(all.nextCursor).toBeNull();
    await api.journal({ userId: clientId, event: "loginFailed", limit: 50 });
    const [restriction] = db.selectWhere.mock.calls.at(-1) as [Parameters<PgDialect["sqlToQuery"]>[0]];
    const query = new PgDialect().sqlToQuery(restriction);
    expect(query.sql).toContain('"audit_log"."actor_id" = $');
    expect(query.sql).toContain('"audit_log"."action" = $');
    expect(query.params).toContain(clientId);
    expect(query.params).toContain("auth.loginFailed");
  });

  it("refuse tout champ inconnu : aucun chemin de page ni jeton ne peut entrer dans la requête", async () => {
    const api = caller({ id: ordinaryAdminId, role: "admin" });
    await expect(api.journal({ path: "/admin?token=secret-fixture" } as never)).rejects.toThrow();
    await expect(api.journal({ token: "Bearer fixture" } as never)).rejects.toThrow();
    await expect(api.journal({ userId: ordinaryAdminId, event: "login", limit: 201 })).rejects.toThrow();
    expect(db.select).not.toHaveBeenCalled();
  });
});
