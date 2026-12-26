import { describe, expect, it } from "vitest";
import { filterContacts, paginate } from "./prospection-list";

const rows = [
  { id: "1", email: "alpha@example.invalid", ownerName: "Alpha", interest: "Pumps", status: "drafted", qualification: "prospect" },
  { id: "2", email: "beta@example.invalid", ownerName: "Beta", interest: "Valves", status: "approved", qualification: "client" },
  { id: "3", email: "gamma@example.invalid", ownerName: "Gamma", interest: "Pumps", status: "drafted", qualification: null },
];

describe("prospecting contact list", () => {
  it("filters by text, status and qualification", () => {
    expect(filterContacts(rows, { query: "pumps" }).map((r) => r.id)).toEqual(["1", "3"]);
    expect(filterContacts(rows, { status: "approved" }).map((r) => r.id)).toEqual(["2"]);
    expect(filterContacts(rows, { qualification: "client" }).map((r) => r.id)).toEqual(["2"]);
    expect(filterContacts(rows, { query: "beta", status: "drafted" })).toEqual([]);
  });

  it("paginates and clamps the page number", () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...rows[0]!, id: String(i) }));
    const first = paginate(many, 1, 25);
    expect(first.items).toHaveLength(25);
    expect(first.pages).toBe(3);
    expect(paginate(many, 99, 25).page).toBe(3);
    expect(paginate(many, 0, 25).page).toBe(1);
    expect(paginate([], 1, 25)).toMatchObject({ items: [], page: 1, pages: 1, total: 0 });
  });
});
