import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { isUniqueViolation } from "../_core/db-errors";
import { productionReleaseControl, productionReleaseDecisions } from "../../drizzle/schema";
import { db } from "../_core/db";
import { getLatestRelease, getMainRevision } from "./github-release";

const TAG_PATTERN = /^v\d{4}\.\d{2}\.\d{2}-[1-9]\d{0,14}$/;
const SHA_PATTERN = /^[0-9a-f]{40}$/;

export type ReleaseCandidate = {
  tag: string;
  url: string;
  commit: string | null;
  publishedAt: string | null;
  eligible: boolean;
  reason: "eligible" | "no_commit" | "not_on_main" | "same_as_deployed";
};

export type ReleaseDecision = {
  id: string;
  action: "deploy" | "rollback" | "maintenance_on" | "maintenance_off";
  tag: string | null;
  commitSha: string | null;
  status: "requested" | "running" | "succeeded" | "failed" | "rejected";
  detail: string | null;
  actorEmail: string | null;
  createdAt: Date;
  finishedAt: Date | null;
};

export async function readMaintenance() {
  const [row] = await db
    .select()
    .from(productionReleaseControl)
    .where(eq(productionReleaseControl.id, 1))
    .limit(1);
  const active = Boolean(row?.maintenance);
  const until = row?.maintenanceUntil ?? null;
  const expired = active && until !== null && until.getTime() <= Date.now();
  return {
    active: active && !expired,
    message: row?.maintenanceMessage ?? null,
    until,
    updatedAt: row?.updatedAt ?? null,
  };
}

export async function setMaintenance(input: {
  active: boolean;
  message?: string | null;
  until?: Date | null;
  actorId: string;
  actorEmail: string | null;
}) {
  const message = input.message?.trim() ? input.message.trim().slice(0, 300) : null;
  const until = input.active ? input.until ?? null : null;
  if (until && until.getTime() <= Date.now()) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "MAINTENANCE_UNTIL_IN_PAST" });
  }
  const [row] = await db
    .insert(productionReleaseControl)
    .values({
      id: 1,
      maintenance: input.active,
      maintenanceMessage: message,
      maintenanceUntil: until,
      updatedBy: input.actorId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: productionReleaseControl.id,
      set: {
        maintenance: input.active,
        maintenanceMessage: message,
        maintenanceUntil: until,
        updatedBy: input.actorId,
        updatedAt: new Date(),
      },
    })
    .returning();
  await recordDecision({
    action: input.active ? "maintenance_on" : "maintenance_off",
    status: "succeeded",
    detail: message,
    actorId: input.actorId,
    actorEmail: input.actorEmail,
  });
  return {
    active: Boolean(row?.maintenance),
    message: row?.maintenanceMessage ?? null,
    until: row?.maintenanceUntil ?? null,
    updatedAt: row?.updatedAt ?? null,
  };
}

export async function recordDecision(input: {
  action: ReleaseDecision["action"];
  tag?: string | null;
  commitSha?: string | null;
  status: ReleaseDecision["status"];
  detail?: string | null;
  actorId?: string | null;
  actorEmail?: string | null;
}) {
  const [row] = await db
    .insert(productionReleaseDecisions)
    .values({
      action: input.action,
      tag: input.tag ?? null,
      commitSha: input.commitSha ?? null,
      status: input.status,
      detail: input.detail ?? null,
      actorId: input.actorId ?? null,
      actorEmail: input.actorEmail ?? null,
      finishedAt: input.status === "requested" || input.status === "running" ? null : new Date(),
    })
    .returning();
  return row;
}

export async function listDecisions(limit = 50): Promise<ReleaseDecision[]> {
  const rows = await db
    .select()
    .from(productionReleaseDecisions)
    .orderBy(desc(productionReleaseDecisions.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    action: row.action as ReleaseDecision["action"],
    tag: row.tag,
    commitSha: row.commitSha,
    status: row.status as ReleaseDecision["status"],
    detail: row.detail,
    actorEmail: row.actorEmail,
    createdAt: row.createdAt,
    finishedAt: row.finishedAt,
  }));
}

/**
 * A release is eligible only when its tag resolves to a commit that is on main
 * and differs from the deployed revision. A different version number alone is
 * never enough (issue #80).
 */
export async function listReleaseCandidates(deployedCommit: string | null) {
  const [latest, main] = await Promise.all([getLatestRelease(), getMainRevision()]);
  if (!latest) return { main, candidates: [] as ReleaseCandidate[] };
  const commit = latest.commit;
  const eligible = Boolean(commit && SHA_PATTERN.test(commit) && main && commit === main);
  const reason: ReleaseCandidate["reason"] = !commit
    ? "no_commit"
    : !main || commit !== main
      ? "not_on_main"
      : deployedCommit && commit === deployedCommit
        ? "same_as_deployed"
        : "eligible";
  return {
    main,
    candidates: [
      {
        tag: latest.tag,
        url: latest.url,
        commit,
        publishedAt: latest.publishedAt,
        eligible: eligible && reason === "eligible",
        reason,
      },
    ],
  };
}

/**
 * Validate an explicit deployment or rollback request. The caller must have
 * re-checked the admin role server-side; this function only validates the
 * target and records the decision. It never exposes a secret or a certificate.
 */
export async function requestReleaseAction(input: {
  action: "deploy" | "rollback";
  tag: string;
  confirmTag: string;
  expectedCommit?: string;
  deployedCommit: string | null;
  actorId: string;
  actorEmail: string | null;
}) {
  if (!TAG_PATTERN.test(input.tag)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "RELEASE_TAG_INVALID" });
  }
  if (input.confirmTag !== input.tag) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "RELEASE_CONFIRMATION_MISMATCH" });
  }
  const { candidates } = await listReleaseCandidates(input.deployedCommit);
  const candidate = candidates.find((item) => item.tag === input.tag);
  if (!candidate || !candidate.commit || (input.expectedCommit && candidate.commit !== input.expectedCommit)) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "RELEASE_NOT_ELIGIBLE" });
  }
  if (input.action === "deploy" && !candidate.eligible) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "RELEASE_NOT_ELIGIBLE" });
  }
  if (input.action === "rollback" && candidate.commit === input.deployedCommit) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "RELEASE_ALREADY_DEPLOYED" });
  }
  try {
    const decision = await recordDecision({
      action: input.action,
      tag: candidate.tag,
      commitSha: candidate.commit,
      status: "requested",
      actorId: input.actorId,
      actorEmail: input.actorEmail,
    });
    return { decision, candidate };
  } catch (error) {
    // The partial unique index allows only one in-flight deployment/rollback.
    if (isUniqueViolation(error)) {
      throw new TRPCError({ code: "CONFLICT", message: "RELEASE_ACTION_IN_PROGRESS" });
    }
    throw error;
  }
}

export async function finishDecision(input: {
  id: string;
  status: "requested" | "running" | "succeeded" | "failed" | "rejected";
  detail?: string | null;
  manual?: boolean;
}) {
  const [row] = await db
    .update(productionReleaseDecisions)
    .set({
      status: input.status,
      detail: input.detail ?? null,
      finishedAt: input.status === "running" || input.status === "requested" ? null : new Date(),
    })
    .where(and(eq(productionReleaseDecisions.id, input.id),
      inArray(productionReleaseDecisions.status, ["requested","running"]),
      input.manual ? sql`coalesce(${productionReleaseDecisions.detail},'') NOT LIKE 'github-run:%'
        AND ${productionReleaseDecisions.createdAt} < now() - interval '2 hours'` : undefined))
    .returning();
  return row ?? null;
}

export async function activeDecision() {
  const rows = await db
    .select()
    .from(productionReleaseDecisions)
    .where(sql`${productionReleaseDecisions.status} IN ('requested', 'running')`)
    .limit(1);
  return rows[0] ?? null;
}
