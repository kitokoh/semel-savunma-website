import { z } from "zod";

export const inboundCaseKind = z.enum(["accountAccess", "siteSupport", "adminQuestion"]);
export const inboundCaseState = z.enum(["new", "inProgress", "done"]);
export const inboundCaseLimit = 100;
const revision = z.uuid().nullable();

export const inboundCase = z.strictObject({
  id: z.uuid(), kind: inboundCaseKind, state: inboundCaseState,
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
});
export const inboundBoard = z.strictObject({
  revision, cases: z.array(inboundCase).max(inboundCaseLimit),
}).refine(value => (value.revision !== null || value.cases.length === 0) &&
  new Set(value.cases.map(item => item.id)).size === value.cases.length &&
  value.cases.every(item => item.createdAt <= item.updatedAt));
export const createInboundCaseInput = z.strictObject({ revision, kind: inboundCaseKind });
export const advanceInboundCaseInput = z.strictObject({
  revision: z.uuid(), id: z.uuid(), state: z.enum(["inProgress", "done"]),
});
export type InboundCase = z.infer<typeof inboundCase>;
export type InboundBoard = z.infer<typeof inboundBoard>;
