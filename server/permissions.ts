import { adminProcedure } from "./_core/trpc";
import { TRPCError } from "@trpc/server";

export function isSuperAdmin(id: string) {
  return !!id && process.env.SUPER_ADMIN_ID === id;
}
export const superAdminProcedure = adminProcedure.use(({ctx,next}) => {
  if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({code:"FORBIDDEN"});
  return next({ctx});
});
