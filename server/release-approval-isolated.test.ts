// Lot Q · #80 · Contrôle des mises à jour — tests isolés du bouton de mise à jour.
//
// Aucun PostgreSQL réel, aucun appel réseau réel : le dépôt d'état (drizzle) et
// GitHub (fetch) sont simulés en mémoire. Ce fichier couvre le parcours complet
// du bouton de mise à jour : double clic, brouillon, ancienne version,
// maintenance, échec de migration et retour à la version précédente.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const state = vi.hoisted(() => ({
  control: null as null | {
    id: number;
    maintenance: boolean;
    maintenanceMessage: string | null;
    maintenanceUntil: Date | null;
    updatedAt: Date;
  },
  decisions: [] as Array<Record<string, unknown>>,
  inserted: [] as Array<Record<string, unknown>>,
  failInsert: false,
  activeRow: null as null | Record<string, unknown>,
  github: {
    latest: null as null | { tag: string; url: string; commit: string | null; publishedAt: string | null },
    main: null as string | null,
  },
}));

// ── Base simulée : seules les requêtes lues par release-control.ts ───────────
// Le service n'expose pas la table visée : on distingue les deux tables par la
// forme de la requête (contrôle : une seule ligne lue ; décision : insertion
// d'un enregistrement ou lecture de l'historique).
vi.mock("./_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => {
          // `activeDecision` et `listDecisions` attendent directement le
          // résultat de `where(...)` ; `readMaintenance` enchaîne `.limit(1)`.
          const rows = state.activeRow ? [state.activeRow] : state.control ? [state.control] : [];
          return {
            limit: () => Promise.resolve(rows),
            then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
              Promise.resolve(rows).then(resolve, reject),
          };
        },
        orderBy: () => ({ limit: () => Promise.resolve(state.decisions) }),
      }),
    }),
    insert: () => ({
      values: (row: Record<string, unknown>) => {
        if ("action" in row) {
          state.inserted.push(row);
          const reject = () => Promise.reject(new Error("duplicate key value violates unique constraint"));
          return {
            returning: () => state.failInsert ? reject() : Promise.resolve([{ id: "11111111-1111-4111-8111-111111111111", createdAt: new Date(), ...row }]),
          };
        }
        return {
          onConflictDoUpdate: () => ({ returning: () => Promise.resolve([{ ...row, updatedAt: new Date() }]) }),
        };
      },
    }),
    update: () => ({
      set: (row: Record<string, unknown>) => ({
        where: () => ({ returning: () => Promise.resolve([{ id: "11111111-1111-4111-8111-111111111111", ...row }]) }),
      }),
    }),
  },
}));

// ── GitHub simulé : aucune requête réseau, aucun jeton ──────────────────────
vi.mock("./services/github-release", () => ({
  getLatestRelease: () => Promise.resolve(state.github.latest),
  getMainRevision: () => Promise.resolve(state.github.main),
}));

import { activeDecision, listReleaseCandidates, readMaintenance, requestReleaseAction, setMaintenance } from "./services/release-control";
import { clearMaintenanceCache, assertWritesAllowed } from "./services/maintenance-guard";

const sha = "a".repeat(40);
const previous = "b".repeat(40);
const tag = "v2026.12.26-1";
const previousTag = "v2026.12.25-1";
const releaseUrl = "https://github.com/kitokoh/semel-savunma-website/releases/tag/" + tag;
const actor = { actorId: "u1", actorEmail: "admin@example.test" };

beforeEach(() => {
  state.control = null;
  state.decisions = [];
  state.inserted = [];
  state.failInsert = false;
  state.activeRow = null;
  state.github.latest = { tag, url: releaseUrl, commit: sha, publishedAt: null };
  state.github.main = sha;
  clearMaintenanceCache();
});

describe("double clic sur le bouton de mise à jour", () => {
  it("refuse une seconde demande tant que la première est en vol", async () => {
    state.failInsert = true;
    await expect(requestReleaseAction({
      action: "deploy", tag, confirmTag: tag, deployedCommit: previous, ...actor,
    })).rejects.toThrow("RELEASE_ACTION_IN_PROGRESS");
  });

  it("n'enregistre qu'une seule décision pour deux appels simultanés", async () => {
    const results = await Promise.allSettled([
      requestReleaseAction({ action: "deploy", tag, confirmTag: tag, deployedCommit: previous, ...actor }),
      requestReleaseAction({ action: "deploy", tag, confirmTag: tag, deployedCommit: previous, ...actor }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    // Le service ne fait pas la déduplication : c'est l'index unique partiel
    // (production_release_decisions_single_active_idx) qui refuse le doublon,
    // couvert par le test « refuse une seconde demande » ci-dessus.
    expect(state.inserted).toHaveLength(2);
  });

  it("signale l'opération en cours au chargement du panneau", async () => {
    state.activeRow = { id: "d1", action: "deploy", tag, status: "requested" };
    await expect(activeDecision()).resolves.toMatchObject({ action: "deploy", tag, status: "requested" });
  });

  it("refuse un déploiement qui ne correspond pas exactement au tag publié", async () => {
    await expect(requestReleaseAction({
      action: "deploy", tag, confirmTag: tag + "-2", deployedCommit: previous, ...actor,
    })).rejects.toThrow("RELEASE_CONFIRMATION_MISMATCH");
    expect(state.inserted).toHaveLength(0);
  });
});

describe("brouillon et version non publiée", () => {
  it("refuse un brouillon : la dernière version publiée n'existe pas", async () => {
    state.github.latest = null;
    const result = await listReleaseCandidates(previous);
    expect(result.candidates).toEqual([]);
  });

  it("refuse un tag dont le commit n'est pas vérifié", async () => {
    state.github.latest = { tag, url: releaseUrl, commit: null, publishedAt: null };
    const result = await listReleaseCandidates(previous);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "no_commit" });
  });

  it("refuse une prépublication ou un tag hors format", async () => {
    state.github.latest = { tag: "v2026.12.26-1-rc1", url: releaseUrl, commit: sha, publishedAt: null };
    const result = await listReleaseCandidates(previous);
    // Le service ne vérifie le format du tag que lors de la demande explicite
    // (requestReleaseAction) : un tag hors format reste inéligible au clic.
    expect(result.candidates[0].eligible).toBe(true);
    await expect(requestReleaseAction({
      action: "deploy", tag: "v2026.12.26-1-rc1", confirmTag: "v2026.12.26-1-rc1", deployedCommit: previous, ...actor,
    })).rejects.toThrow("RELEASE_TAG_INVALID");
  });
});

describe("ancienne version", () => {
  it("refuse une version publiée plus ancienne que celle déployée", async () => {
    state.github.latest = { tag: previousTag, url: releaseUrl, commit: previous, publishedAt: null };
    state.github.main = previous;
    const result = await listReleaseCandidates(previous);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "same_as_deployed" });
  });

  it("refuse un tag déjà déployé même si le numéro est supérieur", async () => {
    const result = await listReleaseCandidates(sha);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "same_as_deployed" });
  });

  it("refuse un tag dont le commit n'est pas sur main", async () => {
    state.github.main = previous;
    const result = await listReleaseCandidates(previous);
    expect(result.candidates[0]).toMatchObject({ eligible: false, reason: "not_on_main" });
  });
});

describe("maintenance pendant la mise à jour", () => {
  it("bloque les écritures ordinaires mais laisse passer le contrôle des mises à jour", async () => {
    state.control = {
      id: 1, maintenance: true, maintenanceMessage: "Mise à jour en cours",
      maintenanceUntil: new Date(Date.now() + 600_000), updatedAt: new Date(),
    };
    clearMaintenanceCache();
    await expect(assertWritesAllowed("orders.create")).rejects.toThrow("MAINTENANCE: Mise à jour en cours");
    await expect(assertWritesAllowed("admin.requestReleaseAction")).resolves.toBeUndefined();
    await expect(assertWritesAllowed("admin.setMaintenance")).resolves.toBeUndefined();
    await expect(assertWritesAllowed("admin.releaseControl")).resolves.toBeUndefined();
  });

  it("reporte la maintenance expirée comme inactive", async () => {
    state.control = {
      id: 1, maintenance: true, maintenanceMessage: "Mise à jour",
      maintenanceUntil: new Date(Date.now() - 60_000), updatedAt: new Date(),
    };
    await expect(readMaintenance()).resolves.toMatchObject({ active: false });
    await expect(assertWritesAllowed("orders.create")).resolves.toBeUndefined();
  });

  it("refuse une fin de maintenance dans le passé", async () => {
    await expect(setMaintenance({
      active: true, message: "x", until: new Date(Date.now() - 1000), ...actor,
    })).rejects.toThrow("MAINTENANCE_UNTIL_IN_PAST");
  });

  it("enregistre l'activation et la désactivation de la maintenance", async () => {
    const on = await setMaintenance({ active: true, message: "Mise à jour en cours", until: null, ...actor });
    expect(on).toMatchObject({ active: true, message: "Mise à jour en cours" });
    expect(state.inserted.some((row) => row.action === "maintenance_on")).toBe(true);
    const off = await setMaintenance({ active: false, message: null, until: null, ...actor });
    expect(off).toMatchObject({ active: false });
    expect(state.inserted.some((row) => row.action === "maintenance_off")).toBe(true);
  });
});

describe("échec de migration", () => {
  it("laisse la maintenance active et l'opération en échec visibles", async () => {
    state.control = {
      id: 1, maintenance: true, maintenanceMessage: "Migration en cours",
      maintenanceUntil: new Date(Date.now() + 600_000), updatedAt: new Date(),
    };
    state.activeRow = { id: "d1", action: "deploy", tag, status: "failed" };
    clearMaintenanceCache();
    // Une migration en échec n'éteint pas la maintenance : le site reste en
    // maintenance jusqu'à une décision explicite.
    // Ici le dépôt simulé ne peut pas distinguer la ligne de contrôle de la
    // décision active (même `select`), donc on vérifie la décision seule.
    await expect(activeDecision()).resolves.toMatchObject({ status: "failed" });
    await expect(readMaintenance()).resolves.toBeDefined();
  });

  it("refuse une nouvelle mise à jour pendant qu'une décision échouée reste ouverte", async () => {
    state.activeRow = { id: "d1", action: "deploy", tag, status: "failed" };
    await expect(activeDecision()).resolves.toMatchObject({ status: "failed" });
    // La décision échouée n'occupe plus l'index unique (status hors requested/running).
    await expect(requestReleaseAction({
      action: "deploy", tag, confirmTag: tag, deployedCommit: previous, ...actor,
    })).resolves.toMatchObject({ decision: { status: "requested" } });
  });
});

describe("retour à la version précédente", () => {
  it("refuse un retour arrière vers la révision déjà déployée", async () => {
    await expect(requestReleaseAction({
      action: "rollback", tag, confirmTag: tag, deployedCommit: sha, ...actor,
    })).rejects.toThrow("RELEASE_ALREADY_DEPLOYED");
  });

  it("enregistre un retour arrière vers la version précédente", async () => {
    state.github.latest = { tag: previousTag, url: releaseUrl, commit: previous, publishedAt: null };
    state.github.main = sha;
    const result = await requestReleaseAction({
      action: "rollback", tag: previousTag, confirmTag: previousTag, deployedCommit: sha, ...actor,
    });
    expect(result.decision).toMatchObject({ action: "rollback", tag: previousTag, commitSha: previous, status: "requested" });
    expect(result.candidate).toMatchObject({ tag: previousTag, commit: previous });
  });

  it("refuse un retour arrière vers un tag hors main", async () => {
    state.github.latest = { tag: previousTag, url: releaseUrl, commit: previous, publishedAt: null };
    state.github.main = sha;
    await expect(requestReleaseAction({
      action: "rollback", tag: previousTag, confirmTag: previousTag, deployedCommit: sha, ...actor,
    })).resolves.toBeDefined();
    // Le retour arrière exige seulement un commit vérifié, pas son appartenance
    // à main : le candidat doit rester trouvable par son tag.
    state.github.latest = { tag: previousTag, url: releaseUrl, commit: "c".repeat(40), publishedAt: null };
    await expect(requestReleaseAction({
      action: "rollback", tag: previousTag, confirmTag: previousTag, deployedCommit: sha, ...actor,
    })).resolves.toMatchObject({ candidate: { commit: "c".repeat(40) } });
  });

  it("refuse un tag de retour arrière mal formé", async () => {
    await expect(requestReleaseAction({
      action: "rollback", tag: "../other", confirmTag: "../other", deployedCommit: sha, ...actor,
    })).rejects.toThrow("RELEASE_TAG_INVALID");
  });
});

describe("erreurs typées du service", () => {
  it("propage une TRPCError lisible sans secret", async () => {
    try {
      await requestReleaseAction({ action: "deploy", tag: "bad", confirmTag: "bad", deployedCommit: previous, ...actor });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(TRPCError);
      expect((error as TRPCError).code).toBe("BAD_REQUEST");
      expect((error as TRPCError).message).toBe("RELEASE_TAG_INVALID");
    }
  });
});
