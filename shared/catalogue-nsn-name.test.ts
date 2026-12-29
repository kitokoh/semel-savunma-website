import { expect, it } from "vitest";
import { stripNsn } from "./catalogue-nsn-name";

const nsn = "5945-01-249-4761";
it.each(["5945 01 249 4761", "5945012494761", nsn, "NSN: 5945012494761"])(
  "only removes the full verified prefix %s", (prefix) => {
    expect(stripNsn(prefix + " JC J2A 003 M6106 19 014 RELAY", nsn)).toBe("JC J2A 003 M6106 19 014 RELAY");
    expect(stripNsn(prefix + " Реле", nsn)).toBe("Реле");
    expect(stripNsn(prefix + " صمام", nsn)).toBe("صمام");
  },
);
it("preserves a suffix, unrelated references and ambiguous names", () => {
  for (const name of [
    "Relay 5945012494761", "12345 5945 01 249 4761 Relay", "59450124947610 Valve",
    "5945012494761 D 1510", "5945012494761 P/N 003", "5945012494761",
    "5945012494761 JC M6106", "5945012494761-X Relay", "5945-01-249-4762 Valve",
  ]) expect(stripNsn(name, nsn), name).toBeNull();
  for (const bad of [null, "", "5945", ".*", "5945-01-249-4761A"]) {
    expect(stripNsn("5945 01 249 4761 Relay", bad)).toBeNull();
  }
});
