import { expect, it } from "vitest";

/** Le retrait tel que le fait scripts/retirer-nsn-noms.ts (nsn renseigné). */
function stripNsn(name: string, nsn: string): string {
  let out = name;
  const spaced = nsn.split("-").join(" ");
  out = out.replace(new RegExp(spaced.replace(/ /g, "\\s+"), "g"), " ");
  out = out.replace(new RegExp(nsn.replace(/\D/g, ""), "g"), " ");
  return out.replace(/\s+/g, " ").trim();
}

it("retire le NSN espacé ou collé sans toucher au reste", () => {
  expect(stripNsn("5945 01 249 4761 JC J2A 003 M6106 19 014 RELAY", "5945-01-249-4761"))
    .toBe("JC J2A 003 M6106 19 014 RELAY");
  expect(stripNsn("100109 3100 1015 12 143 5512 HOEHENRICHTVORRICHT", "1015-12-143-5512"))
    .toBe("100109 3100 HOEHENRICHTVORRICHT");
  expect(stripNsn("352202053901 5945 00 116 2707 RELAY ELECTROMAGNETIC", "5945-00-116-2707"))
    .toBe("352202053901 RELAY ELECTROMAGNETIC");
  expect(stripNsn("RECHENGERAET BALLISTIK 1220121475617", "1220-12-147-5617"))
    .toBe("RECHENGERAET BALLISTIK");
});
