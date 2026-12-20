import { z } from "zod";

export const cloudflareAccountId = z.string().regex(/^[a-f0-9]{32}$/);
export const ibmProjectId = z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
export const ibmInstanceCrn = z.string().regex(/^crn:v1:bluemix:public:pm-20:eu-de:a\/[a-f0-9]{32}:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}::$/);

const cloudflareRoute = z.object({ accountId: cloudflareAccountId });
const ibmRoute = z.object({ projectId: ibmProjectId, instanceCrn: ibmInstanceCrn });

export type CloudDraftRouting = { accountId?: string; projectId?: string; instanceCrn?: string };

export function readCloudDraftRouting(provider: string, raw: CloudDraftRouting): CloudDraftRouting | null {
  if (provider === "cloudflare" && !raw.projectId && !raw.instanceCrn) {
    return cloudflareRoute.safeParse(raw).data ?? null;
  }
  if (provider === "ibm" && !raw.accountId) return ibmRoute.safeParse(raw).data ?? null;
  return provider === "openrouter" || provider === "groq"
    ? raw.accountId || raw.projectId || raw.instanceCrn ? null : {}
    : null;
}

const tokenBody = z.object({
  token_type: z.string().regex(/^bearer$/i),
  access_token: z.string().min(16).max(16_384).regex(/^[a-zA-Z0-9._~-]+$/),
});
const instanceList = z.object({
  next: z.null().optional(),
  total_count: z.literal(1).optional(),
  resources: z.array(z.object({ entity: z.object({
    status: z.literal("active"),
    plan: z.object({ name: z.literal("lite") }),
    crn: ibmInstanceCrn,
  }) })).length(1),
});

const ibmOrigin = "https://eu-de.ml.cloud.ibm.com";
// Published active date for SaaS /ml/v1, plus the exact public /ml/v4/instances
// version pinned in the IBM Runtime API example.
export const ibmDraftEndpoint = ibmOrigin + "/ml/v1/text/chat?version=2024-03-14";

// Never cache positive results, follow pagination or redirect, or send notes
// while obtaining the bearer or verifying the project-scoped Runtime plan.
export async function ibmLiteBearer(
  transport: typeof fetch,
  key: string,
  routing: CloudDraftRouting,
  network: Pick<RequestInit, "cache" | "redirect" | "signal">,
  readJson: (response: Response) => Promise<unknown>,
): Promise<string | null> {
  try {
    const route = ibmRoute.parse(routing);
    const auth = await transport("https://iam.cloud.ibm.com/identity/token", {
      ...network,
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ grant_type: "urn:ibm:params:oauth:grant-type:apikey", apikey: key }),
    });
    if (!auth.ok) { void auth.body?.cancel().catch(() => {}); return null; }
    const token = tokenBody.parse(await readJson(auth)).access_token;
    const url = ibmOrigin + "/ml/v4/instances?" + new URLSearchParams({
      version: "2020-09-01", project_id: route.projectId, limit: "2",
    });
    const probe = await transport(url, {
      ...network,
      method: "GET",
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    });
    if (!probe.ok) { void probe.body?.cancel().catch(() => {}); return null; }
    const result = instanceList.parse(await readJson(probe));
    return result.resources[0].entity.crn === route.instanceCrn ? token : null;
  } catch {
    return null;
  }
}
