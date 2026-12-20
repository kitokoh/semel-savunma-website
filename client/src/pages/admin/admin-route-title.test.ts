import { describe, expect, it } from "vitest";
import { isAdminPageActive } from "./admin-route-title";

describe("admin top-bar page selection", () => {
  it("selects the dashboard only at its own route", () => {
    expect(isAdminPageActive("/admin/", "/admin")).toBe(true);
    expect(isAdminPageActive("/admin/mailbox", "/admin")).toBe(false);
  });

  it("keeps the matching title for query-selected tabs and nested pages", () => {
    expect(isAdminPageActive("/admin/integrations?tab=ai-api", "/admin/integrations")).toBe(true);
    expect(isAdminPageActive("/admin/mailbox/message", "/admin/mailbox")).toBe(true);
  });

  it("does not treat similarly named routes as nested pages", () => {
    expect(isAdminPageActive("/admin/mailbox-old", "/admin/mailbox")).toBe(false);
    expect(isAdminPageActive("/fr", "/admin")).toBe(false);
  });
});
