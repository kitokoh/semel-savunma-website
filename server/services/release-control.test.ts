import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  control: null as null | { id: number; maintenance: boolean; maintenanceMessage: string | null; maintenanceUntil: Date | null; updatedAt: Date },
  decisions: [] as Array<Record<string, unknown>>,
  inserted: [] as Array<Record<string, unknown>>,
  updated: [] as Array<Record<string, unknown>>,
  failInsert: false,
}));

vi.mock("../_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: () => Promise.resolve(state.control ? [state.control] : []) }),
        orderBy: () => ({ limit: () => Promise.resolve(state.decisions) }),
      }),
    }),
    insert: () => ({
      values: (row: Record<string, unknown>) => {
        state.inserted.push(row);
        const reject = () => Promise.reject(new Error("duplicate key value violates unique constraint"));
        return {
          onConflictDoUpdate: () => ({ returning: () => Promise.resolve([{ ...row, updatedAt: new Date() }]) }),
          returning: () => state.failInsert ? reject() : Promise.resolve([{ id: "11111111-1111-4111-8111-111111111111", createdAt: new Date(), ...row }]),
        };
      },
    }),
    update: () => ({
      set: (row: Record<string, unknown>) => {
        state.updated.push(row);
        return { where: () => ({ returning: () => Promise.resolve([{ id: "11111111-1111-4111-8111-111111111111", ...row }]) }) };
      },
    }),
  },
}));

const github = vi.hoisted(() => ({
  latest: null as null | { tag: string; url: string; commit: string | null; publishedAt: string | null },
  main: null as string | null,
}));
vi.mock("./github-release", () => ({
  getLatestRelease: () => Promise.resolve(github.latest),
  getMainRevision: () => Promise.resolve(github.main),
}));

import {
  listReleaseCandidates,
  readMaintenance,
  requestReleaseAction,
  setMaintenance,
} from "./release-control";

const sha = "a".repeat(40);
const other = "b".repeat(40);

beforeEach(() => {
  state.control = null;
  state.decisions = [];
  state.inserted = [];
  state.updated = [];
  state.failInsert = false;
  github.latest = { tag: "v2026.12.26-1", url: "https://github.com/kitokoh/semel-savunma-website/releases/tag/v2026.12.26-1", commit: sha, publishedAt: null };
  github.main = sha;
});

describe("release candidates", () => {
  it("accepts a tag whose commit is on main and differs from the deployed revision", async () => {
    const result = await listReleaseCandidates(other);
    expect(result.candidates[0]).toMatchObject({ tag: "v2026.12.26-1", commit: sha, eligible: true, reason: "eligible" });
  });

  it("refuses a tag whose commit is not on main even when the version number is higher", async () => {
    github.main = other;
    const result = await listReleaseCandidates(other);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "not_on_main" });
  });

  it("refuses a tag that resolves to the already deployed revision", async () => {
    const result = await listReleaseCandidates(sha);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "same_as_deployed" });
  });

  it("refuses a tag without a verified commit", async () => {
    github.latest = { ...github.latest!, commit: null };
    const result = await listReleaseCandidates(other);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "no_commit" });
  });
});

describe("explicit release action", () => {
  it("requires the exact tag confirmation", async () => {
    await expect(requestReleaseAction({
      action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-2",
      deployedCommit: other, actorId: "u1", actorEmail: "admin@example.test",
    })).rejects.toThrow("RELEASE_CONFIRMATION_MISMATCH");
    expect(state.inserted).toHaveLength(0);
  });

  it("rejects an ineligible tag", async () => {
    github.main = other;
    await expect(requestReleaseAction({
      action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1",
      deployedCommit: other, actorId: "u1", actorEmail: "admin@example.test",
    })).rejects.toThrow("RELEASE_NOT_ELIGIBLE");
  });

  it("records a single requested decision for an eligible tag", async () => {
    const result = await requestReleaseAction({
      action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1",
      deployedCommit: other, actorId: "u1", actorEmail: "admin@example.test",
    });
    expect(result.decision).toMatchObject({ action: "deploy", tag: "v2026.12.26-1", commitSha: sha, status: "requested" });
    expect(state.inserted[0]).toMatchObject({ action: "deploy", status: "requested", actorEmail: "admin@example.test" });
  });

  it("refuses a second in-flight action", async () => {
    state.failInsert = true;
    await expect(requestReleaseAction({
      action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1",
      deployedCommit: other, actorId: "u1", actorEmail: "admin@example.test",
    })).rejects.toThrow("RELEASE_ACTION_IN_PROGRESS");
  });

  it("refuses a rollback to the revision already deployed", async () => {
    await expect(requestReleaseAction({
      action: "rollback", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1",
      deployedCommit: sha, actorId: "u1", actorEmail: "admin@example.test",
    })).rejects.toThrow("RELEASE_ALREADY_DEPLOYED");
  });
});

describe("maintenance switch", () => {
  it("reports an expired maintenance window as inactive", async () => {
    state.control = { id: 1, maintenance: true, maintenanceMessage: "Mise à jour", maintenanceUntil: new Date(Date.now() - 60_000), updatedAt: new Date() };
    await expect(readMaintenance()).resolves.toMatchObject({ active: false, message: "Mise à jour" });
  });

  it("reports an active maintenance window", async () => {
    state.control = { id: 1, maintenance: true, maintenanceMessage: "Mise à jour", maintenanceUntil: new Date(Date.now() + 600_000), updatedAt: new Date() };
    await expect(readMaintenance()).resolves.toMatchObject({ active: true });
  });

  it("refuses an end date in the past", async () => {
    await expect(setMaintenance({
      active: true, message: "x", until: new Date(Date.now() - 1000),
      actorId: "u1", actorEmail: "admin@example.test",
    })).rejects.toThrow("MAINTENANCE_UNTIL_IN_PAST");
  });

  it("records the decision when maintenance is switched on", async () => {
    const result = await setMaintenance({
      active: true, message: "Mise à jour en cours", until: null,
      actorId: "u1", actorEmail: "admin@example.test",
    });
    expect(result).toMatchObject({ active: true, message: "Mise à jour en cours" });
    expect(state.inserted.some((row) => row.action === "maintenance_on")).toBe(true);
  });
});
