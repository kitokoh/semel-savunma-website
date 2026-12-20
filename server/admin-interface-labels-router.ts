import { TRPCError } from "@trpc/server";
import { adminLabelQuery, adminLabelReset, adminLabelSave } from "@shared/admin-interface-labels";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import { readAdminInterfaceLabels, restoreAdminInterfaceLabel, saveAdminInterfaceLabel } from "./admin-interface-labels-store";

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "ADMIN_LABELS_UNAVAILABLE" });
}
function conflict() {
  return new TRPCError({ code: "CONFLICT", message: "ADMIN_LABELS_CHANGED" });
}
export const adminInterfaceLabelsRouter = router({
  labels: adminProcedure.input(adminLabelQuery).query(async ({ ctx, input }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    try {
      return { ...await readAdminInterfaceLabels(input.locale), canEdit: isSuperAdmin(ctx.user.id) };
    } catch {
      throw unavailable();
    }
  }),
  save: superAdminProcedure.input(adminLabelSave).mutation(async ({ ctx, input }) => {
    let result;
    try { result = await saveAdminInterfaceLabel(input, ctx.user.id); }
    catch { throw unavailable(); }
    if (!result) throw conflict();
    return { ...result, canEdit: true as const };
  }),
  restore: superAdminProcedure.input(adminLabelReset).mutation(async ({ ctx, input }) => {
    let result;
    try { result = await restoreAdminInterfaceLabel(input, ctx.user.id); }
    catch { throw unavailable(); }
    if (!result) throw conflict();
    return { ...result, canEdit: true as const };
  }),
});
