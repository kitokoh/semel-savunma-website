import { adminProcedure, router } from "./_core/trpc";
import { operationsHealth } from "./operations-health";

export const operationsHealthRouter = router({
  status: adminProcedure.query(({ ctx }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    return operationsHealth();
  }),
});
