import { describe, expect, it } from "vitest";
import {
  buildDefensePartsTedRequest, normalizeNsn, reduceDefensePartsTedResponse,
  type VerifiedDefenseBuyer,
} from "./defense-parts-ted";

const BUYERS: readonly VerifiedDefenseBuyer[] = [
  { registryId: "123456789", country: "FRA" },
];
const TODAY = "2026-12-21";

const notice = (over: Record<string, unknown> = {}) => ({
  "publication-number": "123456-2026",
  "buyer-identifier": "123456789",
  "buyer-country": "FRA",
  "classification-cpv": ["35000000"],
  "notice-type": "cn-standard",
  "deadline-receipt-tender-date-lot": "2027-01-15",
  "notice-title": { en: "Defense spare parts" },
  ...over,
});

describe("normalizeNsn", () => {
  it("accepte la forme lisible et la forme sans tirets", () => {
    expect(normalizeNsn("2530-01-412-7788")).toBe("2530-01-412-7788");
    expect(normalizeNsn("2530014127788")).toBe("2530-01-412-7788");
  });

  it("refuse un NSN mal formé plutôt que de le corriger", () => {
    expect(normalizeNsn("2530-01-412-778")).toBeNull();
    expect(normalizeNsn("abcd-01-412-7788")).toBeNull();
    expect(normalizeNsn("")).toBeNull();
  });
});

describe("buildDefensePartsTedRequest", () => {
  it("reste inerte sans acheteur vérifié", () => {
    expect(buildDefensePartsTedRequest([])).toBeNull();
    expect(buildDefensePartsTedRequest([{ registryId: "abc", country: "FRA" }])).toBeNull();
  });

  it("construit la requête avec les CPV défense et les libellés exacts", () => {
    const request = buildDefensePartsTedRequest(BUYERS);
    expect(request).not.toBeNull();
    expect(request!.body.query).toContain("classification-cpv IN (35000000 44000000 30000000)");
    expect(request!.body.query).toContain("buyer-identifier = 123456789 AND buyer-country = FRA");
    expect(request!.body.limit).toBe(20);
  });
});

describe("reduceDefensePartsTedResponse", () => {
  it("retient un avis de pièces détachées de défense et son NSN", () => {
    const rows = reduceDefensePartsTedResponse(
      { notices: [notice({ nsn: ["2530-01-412-7788"] })] }, TODAY, BUYERS,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].nsn).toEqual(["2530-01-412-7788"]);
    expect(rows[0].state).toBe("requires-defense-review");
  });

  it("accepte un titre qui porte un NSN lisible", () => {
    const rows = reduceDefensePartsTedResponse(
      { notices: [notice({ "notice-title": { en: "Spare parts NSN 2530-01-412-7788" } })] }, TODAY, BUYERS,
    );
    expect(rows).toHaveLength(1);
  });

  it("rejette un titre agricole ou civil", () => {
    const rows = reduceDefensePartsTedResponse(
      { notices: [notice({ "notice-title": { en: "Agricultural machinery spare parts" } })] }, TODAY, BUYERS,
    );
    expect(rows).toEqual([]);
  });

  it("rejette un NSN mal formé au lieu de le deviner", () => {
    const rows = reduceDefensePartsTedResponse(
      { notices: [notice({ nsn: ["2530-01-412-77"] })] }, TODAY, BUYERS,
    );
    expect(rows[0].nsn).toEqual([]);
  });

  it("échoue fermé sans acheteur approuvé ou sur un pays incohérent", () => {
    expect(reduceDefensePartsTedResponse({ notices: [notice()] }, TODAY, [])).toEqual([]);
    const rows = reduceDefensePartsTedResponse(
      { notices: [notice({ "buyer-country": "DEU" })] }, TODAY, BUYERS,
    );
    expect(rows).toEqual([]);
  });

  it("rejette un CPV hors périmètre et une échéance dépassée", () => {
    expect(reduceDefensePartsTedResponse(
      { notices: [notice({ "classification-cpv": ["99999999"] })] }, TODAY, BUYERS,
    )).toEqual([]);
    expect(reduceDefensePartsTedResponse(
      { notices: [notice({ "deadline-receipt-tender-date-lot": "2026-12-21" })] }, TODAY, BUYERS,
    )).toEqual([]);
  });

  it("déduplique sur le numéro de publication (ambigu = écarté)", () => {
    const rows = reduceDefensePartsTedResponse(
      { notices: [notice(), notice({ "buyer-country": "FRA" })] }, TODAY, BUYERS,
    );
    expect(rows).toEqual([]);
  });
});
