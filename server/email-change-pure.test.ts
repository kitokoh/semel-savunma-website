// Règles pures du changement d'adresse — aucune base, aucun réseau.
import { describe, expect, it } from "vitest";
import { normalizeEmailChangeAddress, sameEmailChangeAddress } from "../shared/email-change";
import {
  EMAIL_CHANGE_RESEND_SECONDS,
  EMAIL_CHANGE_TTL_MINUTES,
  emailChangeExpiry,
  emailChangeTrpcError,
  hasPendingSameTarget,
  hashEmailChangeToken,
  isRequestExpired,
  isResendThrottled,
  isSessionActive,
} from "./services/email-change";

describe("shared/email-change", () => {
  it("normalise espaces et casse, refuse ce qui n'est pas une adresse", () => {
    expect(normalizeEmailChangeAddress("  Nouvelle.Adresse@Example.INVALID ")).toBe("nouvelle.adresse@example.invalid");
    expect(normalizeEmailChangeAddress("")).toBeNull();
    expect(normalizeEmailChangeAddress("pas-une-adresse")).toBeNull();
    expect(normalizeEmailChangeAddress("a@b")).toBeNull();
    expect(normalizeEmailChangeAddress("a..b@example.invalid")).toBeNull();
    expect(normalizeEmailChangeAddress(null)).toBeNull();
  });

  it("compare deux saisies normalisées", () => {
    expect(sameEmailChangeAddress(" Compte@Example.invalid ", "compte@example.invalid")).toBe(true);
    expect(sameEmailChangeAddress("compte@example.invalid", "autre@example.invalid")).toBe(false);
    expect(sameEmailChangeAddress("invalide", "invalide")).toBe(false);
  });
});

describe("services/email-change (règles)", () => {
  it("expire exactement après la durée annoncée", () => {
    const start = new Date("2027-01-01T10:00:00.000Z");
    const expiry = emailChangeExpiry(start);
    expect(expiry.getTime() - start.getTime()).toBe(EMAIL_CHANGE_TTL_MINUTES * 60_000);
    expect(isRequestExpired(expiry, start)).toBe(false);
    expect(isRequestExpired(expiry, expiry)).toBe(true);
    expect(isRequestExpired(expiry, new Date(expiry.getTime() + 1))).toBe(true);
  });

  it("considère une session révoquée ou expirée comme inactive", () => {
    const now = new Date("2027-01-01T10:00:00.000Z");
    expect(isSessionActive({ revokedAt: null, expiresAt: new Date("2027-01-02T00:00:00Z") }, now)).toBe(true);
    expect(isSessionActive({ revokedAt: new Date("2027-01-01T09:00:00Z"), expiresAt: new Date("2027-01-02T00:00:00Z") }, now)).toBe(false);
    expect(isSessionActive({ revokedAt: null, expiresAt: new Date("2027-01-01T09:00:00Z") }, now)).toBe(false);
  });

  it("bloque un renvoi trop rapproché", () => {
    const now = new Date("2027-01-01T10:00:00.000Z");
    const recent = new Date(now.getTime() - (EMAIL_CHANGE_RESEND_SECONDS - 5) * 1000);
    const old = new Date(now.getTime() - (EMAIL_CHANGE_RESEND_SECONDS + 5) * 1000);
    expect(isResendThrottled([{ createdAt: recent }], now)).toBe(true);
    expect(isResendThrottled([{ createdAt: old }], now)).toBe(false);
    expect(isResendThrottled([], now)).toBe(false);
  });

  it("reconnaît une demande en attente sur la même cible", () => {
    const now = new Date("2027-01-01T10:00:00.000Z");
    const pending = {
      targetEmail: "cible@example.invalid",
      expiresAt: new Date(now.getTime() + 60_000),
      usedAt: null,
      cancelledAt: null,
    };
    expect(hasPendingSameTarget([pending], "cible@example.invalid", now)).toBe(true);
    expect(hasPendingSameTarget([pending], "autre@example.invalid", now)).toBe(false);
    expect(hasPendingSameTarget([{ ...pending, usedAt: now }], "cible@example.invalid", now)).toBe(false);
    expect(hasPendingSameTarget([{ ...pending, cancelledAt: now }], "cible@example.invalid", now)).toBe(false);
    expect(hasPendingSameTarget([{ ...pending, expiresAt: now }], "cible@example.invalid", now)).toBe(false);
  });

  it("ne stocke jamais le jeton en clair : le hash est stable et non réversible", () => {
    const token = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const hash = hashEmailChangeToken(token);
    expect(hash).toHaveLength(64);
    expect(hash).not.toContain(token);
    expect(hashEmailChangeToken(token)).toBe(hash);
    expect(hashEmailChangeToken(token + "x")).not.toBe(hash);
  });

  it("traduit chaque raison d'échec en code tRPC lisible, sans détail interne", () => {
    expect(emailChangeTrpcError("address-taken").code).toBe("CONFLICT");
    expect(emailChangeTrpcError("recent-auth").code).toBe("UNAUTHORIZED");
    expect(emailChangeTrpcError("resend-too-soon").code).toBe("TOO_MANY_REQUESTS");
    expect(emailChangeTrpcError("wrong-account").code).toBe("FORBIDDEN");
    expect(emailChangeTrpcError("expired").code).toBe("BAD_REQUEST");
    expect(emailChangeTrpcError("used").code).toBe("BAD_REQUEST");
    expect(emailChangeTrpcError("cancelled").code).toBe("BAD_REQUEST");
    expect(emailChangeTrpcError("not-found").code).toBe("NOT_FOUND");
    expect(emailChangeTrpcError("mail-not-sent").code).toBe("BAD_GATEWAY");
    for (const reason of ["invalid", "address-taken", "expired"] as const) {
      const message = emailChangeTrpcError(reason).message;
      expect(message).not.toMatch(/select |insert |update |token|hash/i);
    }
  });
});
