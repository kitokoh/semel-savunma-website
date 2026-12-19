import { z } from "zod";
import { freeReplyRequest, openRouterEndpoint } from "../shared/mailAI";
import { request as httpRequest } from "node:http";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "./_core/trpc";
import { env } from "./_core/env";
import { superAdminProcedure, isSuperAdmin } from "./permissions";
import { outboundFetch } from "./_core/fetch";
import { mailPreferences } from "./services/email";
import { readIntegration, saveIntegration } from "./services/integration-settings";

const folder = z.enum(["inbox", "sent"]);
const account = z.enum(["info","contact","resend"]);
const bridgePath = () => process.env.SEMEL_MAIL_BRIDGE;
const listSchema = z.object({data:z.array(z.lazy(() => summary)),has_more:z.boolean()});

async function local<T>(action: string, input: object, schema: z.ZodType<T>): Promise<T> {
  const bridge = bridgePath();
  if (!bridge) throw new TRPCError({code:"PRECONDITION_FAILED",message:"VDS"});
  const body = JSON.stringify({...input,action});
  return new Promise<T>((resolve,reject) => {
    const fail = () => reject(new TRPCError({code:"BAD_GATEWAY",message:"VDS"}));
    const req = httpRequest({socketPath:bridge,method:"POST",path:"/",
      headers:{"Content-Length":Buffer.byteLength(body),"Content-Type":"application/json"}}, res => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", chunk => { raw += chunk; });
      res.on("error",fail);
      res.on("end", () => {
        if (res.statusCode !== 200) return fail();
        try { resolve(schema.parse(JSON.parse(raw))); } catch { fail(); }
      });
    });
    req.on("error",fail);
    req.setTimeout(30000, () => req.destroy());
    req.end(body);
  });
}
const summary = z.object({
  id: z.uuid(), from: z.string(), to: z.array(z.string()).nullish(), logOnly:z.boolean().optional(),
  subject: z.string().nullish(), created_at: z.string(), last_event: z.string().nullish(),
});
const detail = summary.extend({
  text: z.string().nullish(), html: z.string().nullish(),
  reply_to: z.array(z.string()).nullish(), message_id: z.string().nullish(),
});
const path = (box: z.infer<typeof folder>) => box === "sent" ? "/emails" : "/emails/receiving";

async function request<T>(url: string, key: string | null, schema: z.ZodType<T>, body?: object, nonce?: string) {
  if (!key) throw new TRPCError({code: "PRECONDITION_FAILED", message: "CONFIG"});
  try {
    const response = await outboundFetch(url, {
      method: body ? "POST" : "GET", redirect: "error", timeoutMs: 30000,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json",
        ...(nonce ? {"Idempotency-Key": nonce} : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new TRPCError({code: "BAD_GATEWAY", message: "HTTP " + response.status});
    return schema.parse(await response.json());
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    throw new TRPCError({code: "BAD_GATEWAY", message: "API"});
  }
}

const resend = "https://api.resend.com";
async function mailboxPreferences() {
  const [mail, integration] = await Promise.all([mailPreferences(), readIntegration("resend")]);
  let environmentKey: string | null = null;
  try {
    environmentKey = env.secret("RESEND_API_KEY");
  } catch {
    // A stored integration is the normal configuration; the environment value
    // keeps existing deployments working until the admin setting is populated.
  }
  return { ...mail, apiKey: integration.secret ?? environmentKey };
}

export function plainBody(mail: {text?: string | null; html?: string | null}) {
  if (mail.text?.trim()) return mail.text;
  // Display as a React text node only, never insert sender markup into the DOM.
  return (mail.html ?? "").slice(0,500000)
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?(?:p|div|br|tr|li)\b[^>]*>/gi, "\n")
    .replace(/<[^<>]*>/g, " ").replace(/&nbsp;/gi," ").replace(/&lt;/gi,"<")
    .replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;/g,"'")
    .replace(/&amp;/gi,"&").replace(/\n{3,}/g,"\n\n").trim();
}

export const mailboxRouter = router({
  status: adminProcedure.query(async ({ctx}) => {
    const [mail, ai] = await Promise.all([mailboxPreferences(), readIntegration("openrouter")]);
    return { local: !!bridgePath(), configured: !!mail.apiKey, from: mail.from, ai: !!ai.secret, canEdit: isSuperAdmin(ctx.user.id) };
  }),
  configureAI: superAdminProcedure.input(z.object({key:z.string().trim().min(10).max(1000).nullable()}))
    .mutation(({ctx,input}) => saveIntegration({provider:"openrouter", settings:{}, updatedBy:ctx.user.id,
      secret:input.key ?? undefined, clearSecret:input.key === null})),
  list: adminProcedure.input(z.object({account,folder, after:z.uuid().optional()})).query(async ({input}) => {
    if (input.account !== "resend") return local("list",input,listSchema);
    const params = new URLSearchParams({limit:"25"});
    if (input.after) params.set("after",input.after);
    return request(resend + path(input.folder) + "?" + params, (await mailboxPreferences()).apiKey,
      listSchema);
  }),
  read: adminProcedure.input(z.object({account,folder,id:z.uuid()})).query(async ({input}) => {
    const mail = input.account !== "resend" ? await local("read",input,detail)
      : await request(resend + path(input.folder) + "/" + input.id, (await mailboxPreferences()).apiKey, detail);
    const reply = mail.reply_to?.[0] || mail.from;
    return {body:plainBody(mail), reply:reply.match(/<([^<>]+)>\s*$/)?.[1] ?? reply,
      messageId:mail.message_id && /^<[^\s<>]{1,900}>$/.test(mail.message_id) ? mail.message_id : undefined};
  }),
  send: adminProcedure.input(z.object({
    account,
    to:z.email(), subject:z.string().trim().min(1).max(500).regex(/^[^\r\n]+$/),
    body:z.string().trim().min(1).max(50000), nonce:z.uuid(),
    messageId:z.string().regex(/^<[^\s<>]{1,900}>$/).optional(),
  })).mutation(async ({input}) => {
    if (input.account !== "resend") return local("send",input,z.object({id:z.uuid()}));
    const {apiKey,from} = await mailboxPreferences();
    if (!from || /[\r\n]/.test(from)) throw new TRPCError({code:"BAD_REQUEST",message:"CONFIG"});
    return request(resend + "/emails", apiKey, z.object({id:z.uuid()}), {
      from,to:[input.to],subject:input.subject,text:input.body,
      ...(input.messageId ? {headers:{"In-Reply-To":input.messageId, References:input.messageId}} : {}),
    },input.nonce);
  }),
  suggest: adminProcedure.input(z.object({excerpt:z.string().trim().min(1).max(8000)})).mutation(async ({input}) => {
    const ai = await readIntegration("openrouter");
    const result = await request(openRouterEndpoint,ai.secret,
      z.object({choices:z.array(z.object({message:z.object({content:z.string().trim().min(1).max(16000)})})).min(1)}),
      freeReplyRequest(input.excerpt));
    return result.choices[0].message.content;
  }),
});
