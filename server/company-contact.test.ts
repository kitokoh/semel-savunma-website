import { describe, expect, it } from "vitest";
import { companyContact } from "../client/src/lib/company-contact";
import { COMPANY } from "../client/src/content/legal";

function settings(values: Record<string,string>) {
  return companyContact((key, fallback) => values[key]?.trim() || fallback, "Konya, Turkey", "Mon–Fri");
}
describe("public contact channels", () => {
  it("keeps translated defaults, without guessing missing register numbers", () => {
    expect(settings({ "contact.address": COMPANY.address, "contact.hours": "Lun – Ven · 08:00 – 18:00 (UTC+3)" }))
      .toMatchObject({ address: "Konya, Turkey", hours: "Mon–Fri", mersis: "", sicil: "" });
  });
  it("uses the CMS location as a single Maps parameter, even with reserved characters", () => {
    const address = "Ankara, Blok A & B #2";
    const data = settings({ "contact.address": address, "contact.hours": "09:00–19:00", "company.sicil": "3456" });
    expect(data).toMatchObject({ address, hours: "09:00–19:00", sicil: "3456" });
    expect(new URL(data.mapsHref).searchParams.get("query")).toBe(address);
  });
  it.each(["0090 (532) 345-18-74", "0532 345 18 74", "5323451874", "+90 532 345 18 74"])("normalizes %s for links", phone => {
    expect(settings({"contact.phone": phone}).phoneHref).toBe("+905323451874");
  });
  it("rejects malformed telephone links", () => {
    expect(settings({"contact.phone":"invalid"}).phoneHref).toBe(COMPANY.phoneHref);
  });
});
