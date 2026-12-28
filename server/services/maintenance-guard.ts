import { TRPCError } from "@trpc/server";
import { readMaintenance } from "./release-control";

// Mutations that must keep working while maintenance is on: signing in/out,
// the release control itself, and the maintenance switch.
const ALLOWED_PREFIXES = [
  "auth.",
  "admin.releaseControl",
  "admin.setMaintenance",
  "admin.requestReleaseAction",
  "admin.finishReleaseDecision",
];

let cached: { expiresAt: number; active: boolean; message: string | null } | null = null;
const CACHE_MS = 5_000;

export function clearMaintenanceCache() {
  cached = null;
}

export async function maintenanceState(): Promise<{ active: boolean; message: string | null }> {
  if (cached && cached.expiresAt > Date.now()) return cached;
  try {
    const state = await readMaintenance();
    cached = { expiresAt: Date.now() + CACHE_MS, active: state.active, message: state.message };
    return cached;
  } catch {
    // Never block writes because the maintenance flag could not be read.
    return { active: false, message: null };
  }
}

export function isMaintenanceExempt(path: string): boolean {
  return ALLOWED_PREFIXES.some((prefix) => path === prefix || path.startsWith(prefix));
}

export async function assertWritesAllowed(path: string) {
  if (isMaintenanceExempt(path)) return;
  const state = await maintenanceState();
  if (state.active) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: state.message ? `MAINTENANCE: ${state.message}` : "MAINTENANCE",
    });
  }
}
