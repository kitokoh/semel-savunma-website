import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ active: false, message: null as string | null }));
vi.mock("./release-control", () => ({
  readMaintenance: () => Promise.resolve({ active: state.active, message: state.message, until: null, updatedAt: null }),
}));

import { assertWritesAllowed, clearMaintenanceCache, isMaintenanceExempt } from "./maintenance-guard";

beforeEach(() => {
  state.active = false;
  state.message = null;
  clearMaintenanceCache();
});

describe("maintenance guard", () => {
  it("lets writes through when maintenance is off", async () => {
    await expect(assertWritesAllowed("orders.create")).resolves.toBeUndefined();
  });

  it("refuses ordinary writes while maintenance is on", async () => {
    state.active = true;
    state.message = "Mise à jour";
    clearMaintenanceCache();
    await expect(assertWritesAllowed("orders.create")).rejects.toThrow("MAINTENANCE: Mise à jour");
  });

  it("keeps sign-in and the maintenance switch available", async () => {
    state.active = true;
    clearMaintenanceCache();
    await expect(assertWritesAllowed("auth.login")).resolves.toBeUndefined();
    await expect(assertWritesAllowed("admin.setMaintenance")).resolves.toBeUndefined();
    await expect(assertWritesAllowed("admin.requestReleaseAction")).resolves.toBeUndefined();
  });

  it("exempts only the documented paths", () => {
    expect(isMaintenanceExempt("auth.login")).toBe(true);
    expect(isMaintenanceExempt("admin.setMaintenance")).toBe(true);
    expect(isMaintenanceExempt("orders.create")).toBe(false);
  });
});
