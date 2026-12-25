import { beforeEach, describe, expect, it } from "vitest";
import { AUTH_RULES, clientAddress, consume, reset, resetAll } from "./rate-limit";

beforeEach(() => resetAll());

describe("consume", () => {
  it("autorise jusqu'à la limite puis refuse", () => {
    const rule = { limit: 3, windowMs: 60_000 };
    expect(consume("k", rule, 0).allowed).toBe(true);
    expect(consume("k", rule, 0).allowed).toBe(true);
    expect(consume("k", rule, 0).allowed).toBe(true);
    const blocked = consume("k", rule, 0);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("rouvre la fenêtre une fois expirée", () => {
    const rule = { limit: 1, windowMs: 1_000 };
    expect(consume("k", rule, 0).allowed).toBe(true);
    expect(consume("k", rule, 500).allowed).toBe(false);
    expect(consume("k", rule, 1_000).allowed).toBe(true);
  });

  it("compte chaque clé séparément", () => {
    const rule = { limit: 1, windowMs: 60_000 };
    expect(consume("a", rule, 0).allowed).toBe(true);
    expect(consume("b", rule, 0).allowed).toBe(true);
    expect(consume("a", rule, 0).allowed).toBe(false);
  });

  it("reset libère un compteur (connexion réussie)", () => {
    const rule = { limit: 1, windowMs: 60_000 };
    consume("k", rule, 0);
    reset("k");
    expect(consume("k", rule, 0).allowed).toBe(true);
  });

  it("annonce un délai d'attente d'au moins une seconde", () => {
    const rule = { limit: 1, windowMs: 200 };
    consume("k", rule, 0);
    const blocked = consume("k", rule, 199);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
  });
});

describe("clientAddress", () => {
  it("prend la première adresse de x-forwarded-for", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(clientAddress(headers)).toBe("203.0.113.7");
  });

  it("retombe sur x-real-ip puis sur unknown", () => {
    expect(clientAddress(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientAddress(new Headers())).toBe("unknown");
  });
});

describe("AUTH_RULES", () => {
  it("borne la connexion par IP et par compte", () => {
    expect(AUTH_RULES.loginByIp.limit).toBeLessThanOrEqual(10);
    expect(AUTH_RULES.loginByAccount.limit).toBeLessThanOrEqual(5);
    expect(AUTH_RULES.signupByIp.limit).toBeLessThanOrEqual(5);
  });
});
