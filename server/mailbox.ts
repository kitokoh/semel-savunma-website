import { z } from "zod";
import { sql } from "drizzle-orm";
import type { AppContext } from "./_core/context";
import { MAILBOX_ATTACHMENT_BASE64, MAILBOX_ATTACHMENT_BYTES, MAILBOX_ATTACHMENT_JSON_LIMIT,
  MAILBOX_ATTACHMENT_LIMIT, MAILBOX_ATTACHMENT_MIME_TYPES,
  MAILBOX_ATTACHMENT_DOWNLOAD_LIMIT, MAILBOX_MIB, attachmentErrorCode, attachmentIssueForFiles, attachmentSize } from "@shared/mailboxAttachments";
import { request as httpRequest } from "node:http";
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "./_core/trpc";
import { env } from "./_core/env";
import { outboundFetch } from "./_core/fetch";
import { mailPreferences } from "./services/email";
import { readIntegration, readMailboxSignature, saveMailboxSignature } from "./services/integration-settings";
import { recordMailboxSend } from "./services/mailbox-audit";
import { MAILBOX_SIGNATURE_LIMIT, normalizeMailboxSignature } from "@shared/mailboxSignatures";

const folder = z.enum(["inbox", "sent"]);
const account = z.enum(["info","contact","resend"]);
const localAccount = z.enum(["info","contact"]);
const signatureOwner = z.object({ account: localAccount, owner: z.uuid() });
const attachmentIndex = z.number().int().nonnegative().max(MAILBOX_ATTACHMENT_LIMIT - 1);
const attachmentManifest = z.object({
  index:attachmentIndex,
  name:z.string().max(90).regex(/^[A-Za-z0-9_-]+\.(?:pdf|png|jpe?g|txt)$/),
  mime:z.enum(MAILBOX_ATTACHMENT_MIME_TYPES),
  size:z.number().int().positive().max(MAILBOX_ATTACHMENT_BYTES),
  sha256:z.string().regex(/^[0-9a-f]{64}$/).optional(),
});
const attachmentData = attachmentManifest.omit({sha256:true}).extend({base64:z.string().max(MAILBOX_ATTACHMENT_BASE64)})
  .refine(a=>attachmentSize(a.base64)===a.size);
const selectedAttachment = attachmentManifest.extend({sha256:z.string().regex(/^[0-9a-f]{64}$/)}).strict();
const upload = z.object({
  name:z.string().min(1,{error:"ATTACHMENT_FORMAT"}).max(255,{error:"ATTACHMENT_FORMAT"}),
  base64:z.string().max(MAILBOX_ATTACHMENT_BASE64,{error:"ATTACHMENT_FILE_SIZE"}),
});
const uploads = z.array(upload).max(MAILBOX_ATTACHMENT_LIMIT,{error:"ATTACHMENT_COUNT"}).superRefine((files, ctx)=>{
  const issue = attachmentIssueForFiles(files.map(file=>({name:file.name,size:attachmentSize(file.base64)})));
  if (issue) ctx.addIssue({code:"custom",message:issue});
});
const mailSend = adminProcedure.use(({ctx,next})=>{
  // Check the declared size before loading the tRPC input. The private
  // socket has an independent cap and the VDS proxy caps streaming bodies.
  const length = ctx.c?.req.header("content-length");
  if (length && Number(length) > MAILBOX_ATTACHMENT_JSON_LIMIT)
    throw new TRPCError({code:"PAYLOAD_TOO_LARGE",message:"ATTACHMENT_GATEWAY_LIMIT"});
  return next();
});
const bridgePath = () => process.env.SEMEL_MAIL_BRIDGE;
const listSchema = z.object({data:z.array(z.lazy(() => summary)),has_more:z.boolean()});

type ContactsReadiness = "ready" | "not_configured" | "bridge_unavailable" | "bridge_outdated" | "store_unavailable";

async function contactsReadiness(): Promise<ContactsReadiness> {
  const socketPath = bridgePath();
  if (!socketPath) return "not_configured";
  return new Promise((resolve) => {
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const done = (state: ContactsReadiness) => {clearTimeout(deadline); resolve(state);};
    try {
      const request = httpRequest({socketPath, method:"HEAD", path:"/contacts-health"}, response => {
        response.resume();
        done(response.statusCode === 204 ? "ready"
          : response.statusCode === 503 ? "store_unavailable"
          : response.statusCode === 404 || response.statusCode === 501 ? "bridge_outdated" : "bridge_unavailable");
      });
      deadline = setTimeout(() => {request.destroy(); done("bridge_unavailable");}, 3000);
      request.on("error",()=>done("bridge_unavailable"));
      request.end();
    } catch {
      done("bridge_unavailable");
    }
  });
}

async function local<T>(action: string, input: object, schema: z.ZodType<T>): Promise<T> {
  const bridge = bridgePath();
  if (!bridge) throw new TRPCError({code:"PRECONDITION_FAILED",message:"VDS"});
  const body = JSON.stringify({...input,action});
  const length = Buffer.byteLength(body);
  const outgoingLimit = action === "send" ? MAILBOX_ATTACHMENT_JSON_LIMIT : 3_500_000;
  if (length > outgoingLimit) throw new TRPCError({code:"PAYLOAD_TOO_LARGE",message:"ATTACHMENT_GATEWAY_LIMIT"});
  return new Promise<T>((resolve,reject) => {
    const fail = () => reject(new TRPCError({code:"BAD_GATEWAY",message:"VDS"}));
    const req = httpRequest({socketPath:bridge,method:"POST",path:"/",
      headers:{"Content-Length":length,"Content-Type":"application/json"}}, res => {
      let raw = "";
      let downloadBytes = 0;
      const download = action === "downloadAttachment";
      const cap = download ? MAILBOX_ATTACHMENT_DOWNLOAD_LIMIT : 3_000_000;
      if (download && Number(res.headers?.["content-length"]) > cap) {
        res.destroy(); fail(); return;
      }
      res.setEncoding("utf8");
      res.on("data", chunk => {
        if (download) downloadBytes += Buffer.byteLength(chunk);
        if (download ? downloadBytes > cap : raw.length + chunk.length > cap) {
          res.destroy(); fail(); return;
        }
        raw += chunk;
      });
      res.on("error",fail);
      res.on("end", () => {
        if (res.statusCode === 404) return reject(new TRPCError({code:"NOT_FOUND",message:"VDS"}));
        if (res.statusCode === 413 || res.statusCode === 415 || res.statusCode === 422) {
          let reason;
          try {reason=attachmentErrorCode(JSON.parse(raw).reason);} catch { /* legacy HTML response */ }
          return reject(new TRPCError({code:res.statusCode===413 ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
            message:reason ?? (res.statusCode===413 ? "ATTACHMENT_GATEWAY_LIMIT" : "ATTACHMENT_FORMAT")}));
        }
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
  attachments:z.array(attachmentManifest).max(MAILBOX_ATTACHMENT_LIMIT).optional(),
  attachments_limited:z.boolean().optional(),
});
const qualification = z.enum(["new","reviewed","archived"]);
const category = z.enum(["general","administrative","team","other"]);
const relationship = z.enum(["unknown","customer","prospect","supplier","carrier","administrative","replacement","automated"]);
const contactsFilter = z.object({
  q:z.string().trim().max(180).optional(),
  state:z.enum(["active","all","new","reviewed","archived"]).optional(),
  category:category.optional(),
});
const contactRow = z.object({
  email:z.string().max(254), status:qualification, category,
  first_seen:z.number().int().nonnegative(), received:z.number().int().nonnegative().nullable(),
  sent:z.number().int().nonnegative().nullable(), relationship, source:z.enum(["mail_observed","manual","history_import"]),
  last_seen:z.number().int().nonnegative().nullable(), received_count:z.number().int().nonnegative().nullable(),
  sent_count:z.number().int().nonnegative().nullable(),
});
const contactImportFile = z.object({
  name:z.string().min(1).max(128).regex(/\.(?:csv|vcf)$/i),
  content:z.string().min(1).max(2_500_000),
}).strict();
const contactImportPreview = z.object({
  batch_id:z.string().regex(/^[0-9a-f]{64}$/), total:z.number().int().nonnegative(), new:z.number().int().nonnegative(),
  existing:z.number().int().nonnegative(), invalid:z.number().int().nonnegative(), duplicates:z.number().int().nonnegative(),
  rows:z.array(z.object({email:z.string().max(254),first_seen:z.number().int().nonnegative().nullable(),existing:z.boolean()})).max(100),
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
  // Keep link destinations in the text rendition of HTML-only messages.
  return (mail.html ?? "").slice(0,500000)
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*\bhref=["'](https?:\/\/[^"'<>\s]+|mailto:[^"'<>\s]+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_all,href:string,label:string) => {
        const text=label.replace(/<[^<>]*>/g," ").trim();
        const destination=href.replace(/&amp;/gi,"&");
        return text===destination ? text : text+" "+destination;
      })
    .replace(/<\/?(?:p|div|br|tr|li)\b[^>]*>/gi, "\n")
    .replace(/<[^<>]*>/g, " ").replace(/&nbsp;/gi," ").replace(/&lt;/gi,"<")
    .replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;/gi,"'")
    .replace(/&amp;/gi,"&").replace(/\n{3,}/g,"\n\n").trim();
}

type DirectoryEntry = {
  email:string; name:string|null; organizationId:string|null; organizationName:string|null;
  customerId:string|null; phones:string[]; whatsapps:string[]; companyHint:string|null;
};
const directoryEmail = z.string().trim().toLowerCase().max(254).email();
const contactNumber = z.string().trim().min(1).max(50);
const numbers = z.array(contactNumber).max(10).transform(values => [...new Set(values)]);
const directoryInput = z.object({
  email:directoryEmail, name:z.string().trim().max(160).nullable(), organizationId:z.uuid().nullable(),
  phones:numbers, whatsapps:numbers,
});
const organizationInput = z.object({
  id:z.uuid().nullable(), name:z.string().trim().min(1).max(200), customerId:z.uuid().nullable(),
});
function directoryHeader(ctx:AppContext) { ctx.c.header("Cache-Control","private, no-store"); }


export const mailboxRouter = router({
  directoryList: adminProcedure.input(z.object({
    q:z.string().trim().max(180).default(""), offset:z.number().int().min(0).max(100000).default(0),
  })).query(async ({ctx,input}) => {
    directoryHeader(ctx);
    const term="%"+input.q+"%";
    const {rows}=await ctx.db.execute<DirectoryEntry>(sql`
      WITH prospects AS (
        SELECT lower(btrim(email)) AS email, max(nullif(btrim(owner_name),'')) AS hint
        FROM prospect_contacts WHERE btrim(email)<>'' GROUP BY lower(btrim(email))
      ), addresses AS (
        SELECT email FROM prospects UNION SELECT email FROM crm_directory
      )
      SELECT a.email,d.name,d.organization_id AS "organizationId",o.name AS "organizationName",
        o.customer_id AS "customerId",coalesce(d.phones,'[]'::jsonb) AS phones,
        coalesce(d.whatsapps,'[]'::jsonb) AS whatsapps,p.hint AS "companyHint"
      FROM addresses a LEFT JOIN crm_directory d ON d.email=a.email
      LEFT JOIN crm_organizations o ON o.id=d.organization_id LEFT JOIN prospects p ON p.email=a.email
      WHERE ${input.q}='' OR a.email ILIKE ${term} OR d.name ILIKE ${term} OR o.name ILIKE ${term} OR p.hint ILIKE ${term}
      ORDER BY a.email LIMIT 51 OFFSET ${input.offset}`);
    return {items:rows.slice(0,50),hasMore:rows.length>50};
  }),
  directoryGet: adminProcedure.input(z.object({email:directoryEmail})).query(async ({ctx,input}) => {
    directoryHeader(ctx);
    const {rows}=await ctx.db.execute<DirectoryEntry>(sql`
      SELECT a.email,d.name,d.organization_id AS "organizationId",o.name AS "organizationName",
        o.customer_id AS "customerId",coalesce(d.phones,'[]'::jsonb) AS phones,
        coalesce(d.whatsapps,'[]'::jsonb) AS whatsapps,
        (SELECT max(nullif(btrim(owner_name),'')) FROM prospect_contacts WHERE lower(btrim(email))=a.email) AS "companyHint"
      FROM (SELECT ${input.email}::text AS email) a LEFT JOIN crm_directory d ON d.email=a.email
      LEFT JOIN crm_organizations o ON o.id=d.organization_id`);
    return rows[0];
  }),
  directorySave: adminProcedure.input(directoryInput).mutation(async ({ctx,input}) => {
    directoryHeader(ctx);
    const {rows}=await ctx.db.execute<{email:string}>(sql`
      INSERT INTO crm_directory(email,name,organization_id,phones,whatsapps)
      VALUES(${input.email},${input.name},${input.organizationId}::uuid,${JSON.stringify(input.phones)}::jsonb,${JSON.stringify(input.whatsapps)}::jsonb)
      ON CONFLICT(email) DO UPDATE SET name=excluded.name,organization_id=excluded.organization_id,
        phones=excluded.phones,whatsapps=excluded.whatsapps,updated_at=now()
      RETURNING email`);
    return rows[0];
  }),
  directoryOrganizations: adminProcedure.query(async ({ctx}) => {
    directoryHeader(ctx);
    return (await ctx.db.execute<{id:string;name:string;customerId:string|null}>(sql`
      SELECT id,name,customer_id AS "customerId" FROM crm_organizations ORDER BY name,id LIMIT 1000`)).rows;
  }),
  directoryCustomers: adminProcedure.input(z.object({q:z.string().trim().max(180).default("")})).query(async ({ctx,input}) => {
    directoryHeader(ctx);
    const term="%"+input.q+"%";
    return (await ctx.db.execute<{id:string;label:string}>(sql`
      SELECT id,coalesce(nullif(btrim(company),''),nullif(btrim(name),''),email)||' · '||email AS label
      FROM users WHERE role='user' AND (email ILIKE ${term} OR name ILIKE ${term} OR company ILIKE ${term})
      ORDER BY label,id LIMIT 100`)).rows;
  }),
  directoryOrganizationSave: adminProcedure.input(organizationInput).mutation(async ({ctx,input}) => {
    directoryHeader(ctx);
    if (input.customerId) {
      const eligible=await ctx.db.execute(sql`SELECT id FROM users WHERE id=${input.customerId} AND role='user'`);
      if (!eligible.rows.length) throw new TRPCError({code:"BAD_REQUEST",message:"Customer account not found."});
    }
    const result=input.id
      ? await ctx.db.execute<{id:string}>(sql`UPDATE crm_organizations SET name=${input.name},
          customer_id=${input.customerId}::uuid,updated_at=now() WHERE id=${input.id} RETURNING id`)
      : await ctx.db.execute<{id:string}>(sql`INSERT INTO crm_organizations(name,customer_id)
          VALUES(${input.name},${input.customerId}::uuid) ON CONFLICT DO NOTHING RETURNING id`);
    if (!result.rows[0]) throw new TRPCError({code:"CONFLICT",message:"Organization already exists or is unavailable."});
    return result.rows[0];
  }),


  // owner keys the browser query by authenticated identity; it never grants
  // permission or chooses the database owner. Only ctx.user.id does that.
  signatureGet: adminProcedure.input(signatureOwner.strict()).query(async ({ctx,input}) => {
    ctx.c?.header("Cache-Control","private, no-store");
    if (input.owner !== ctx.user.id) throw new TRPCError({code:"FORBIDDEN"});
    try { return await readMailboxSignature(ctx.user.id, input.account); }
    catch { throw new TRPCError({code:"SERVICE_UNAVAILABLE",message:"MAILBOX_SIGNATURE_UNAVAILABLE"}); }
  }),
  signatureSave: adminProcedure.input(signatureOwner.extend({
    text: z.string().max(MAILBOX_SIGNATURE_LIMIT * 2)
      .refine(value => normalizeMailboxSignature(value) !== undefined, "MAILBOX_SIGNATURE_INVALID"),
    expectedRevision: z.uuid().nullable(),
  }).strict()).mutation(async ({ctx,input}) => {
    ctx.c?.header("Cache-Control","private, no-store");
    if (input.owner !== ctx.user.id) throw new TRPCError({code:"FORBIDDEN"});
    let saved;
    try { saved = await saveMailboxSignature(ctx.user.id, input.account, input.text, input.expectedRevision); }
    catch { throw new TRPCError({code:"SERVICE_UNAVAILABLE",message:"MAILBOX_SIGNATURE_UNAVAILABLE"}); }
    if (!saved) throw new TRPCError({code:"CONFLICT",message:"MAILBOX_SIGNATURE_CHANGED"});
    return saved;
  }),
  inboxNotices: adminProcedure.query(({ctx}) => {
    ctx.c?.header("Cache-Control","private, no-store");
    return bridgePath() ? local("inboxNotices", {}, z.object({
      generation: z.int().nonnegative(), info: z.int().nonnegative(), contact: z.int().nonnegative(),
    })) : null;
  }),
  contactsAvailability: adminProcedure.query(({ctx}) => {
    ctx.c?.header("Cache-Control","private, no-store");
    return contactsReadiness();
  }),
  contactsList: adminProcedure.input(contactsFilter.extend({
    offset:z.number().int().min(0).max(100000).optional(),
  })).query(({ctx,input})=>{
    ctx.c?.header("Cache-Control","private, no-store");
    return local("contactsList",input,z.object({data:z.array(contactRow).max(25),has_more:z.boolean()}));
  }),
  contactsCreate: adminProcedure.input(z.object({
    email:z.string().trim().max(254).regex(/^[^<>\s,;@]+@[^<>\s,;@]+$/),
  }).strict()).mutation(({ctx,input})=>{
    ctx.c?.header("Cache-Control","private, no-store");
    return local("contactsCreate",{email:input.email.toLowerCase()},z.object({created:z.boolean()}));
  }),
  contactsUpdate: adminProcedure.input(z.object({
    email:z.string().max(254).regex(/^[^<>\s,;@]+@[^<>\s,;@]+$/),status:qualification,category,relationship:relationship.default("unknown"),
  }))
    .mutation(async ({ctx,input})=>{
      ctx.c?.header("Cache-Control","private, no-store");
      const result = await local("contactsUpdate",input,z.object({ok:z.boolean()}));
      if (!result.ok) throw new TRPCError({code:"NOT_FOUND"});
      return result;
    }),
  contactsExport: adminProcedure.input(contactsFilter).mutation(({ctx,input})=>{
    ctx.c?.header("Cache-Control","private, no-store");
    return local("contactsExport",input,z.union([z.object({csv:z.string().max(2_000_000)}),z.object({too_many:z.literal(true)})]));
  }),
  contactsImportPreview: adminProcedure.input(contactImportFile).mutation(({ctx,input})=>{
    ctx.c?.header("Cache-Control","private, no-store");
    return local("contactsImportPreview",input,contactImportPreview);
  }),
  contactsImport: adminProcedure.input(contactImportFile).mutation(({ctx,input})=>{
    ctx.c?.header("Cache-Control","private, no-store");
    return local("contactsImport",{...input,actor:String(ctx.user.id)},z.object({
      batch_id:z.string().regex(/^[0-9a-f]{64}$/),new:z.number().int().nonnegative(),existing:z.number().int().nonnegative(),
      invalid:z.number().int().nonnegative().optional(),duplicates:z.number().int().nonnegative().optional(),
      already_imported:z.boolean(),undone:z.boolean(),
    }));
  }),
  contactsImportUndo: adminProcedure.input(z.object({batch_id:z.string().regex(/^[0-9a-f]{64}$/)})).mutation(({ctx,input})=>{
    ctx.c?.header("Cache-Control","private, no-store");
    return local("contactsImportUndo",input,z.object({undone:z.literal(true),removed:z.number().int().nonnegative(),kept:z.number().int().nonnegative()}));
  }),
  status: adminProcedure.query(async () => {
    const mail = await mailboxPreferences();
    return { local: !!bridgePath(), configured: !!mail.apiKey, from: mail.from };
  }),
  list: adminProcedure.input(z.object({account,folder, after:z.uuid().optional()})).query(async ({input}) => {
    if (input.account !== "resend") return local("list",input,listSchema);
    const params = new URLSearchParams({limit:"25"});
    if (input.after) params.set("after",input.after);
    return request(resend + path(input.folder) + "?" + params, (await mailboxPreferences()).apiKey,
      listSchema);
  }),
  read: adminProcedure.input(z.object({account,folder,id:z.uuid()})).query(async ({ctx,input}) => {
    ctx.c?.header("Cache-Control","private, no-store");
    const mail = input.account !== "resend" ? await local("read",input,detail)
      : await request(resend + path(input.folder) + "/" + input.id, (await mailboxPreferences()).apiKey, detail);
    const reply = mail.reply_to?.[0] || mail.from;
    return {body:plainBody(mail), reply:reply.match(/<([^<>]+)>\s*$/)?.[1] ?? reply,
      attachments:input.account==="resend" ? [] : mail.attachments ?? [],
      attachmentsLimited:input.account!=="resend" && !!mail.attachments_limited,
      messageId:mail.message_id && /^<[^\s<>]{1,900}>$/.test(mail.message_id) ? mail.message_id : undefined};
  }),
  downloadAttachment: adminProcedure.input(z.object({account:localAccount,folder,id:z.uuid(),selected:selectedAttachment}).strict())
    .mutation(async ({ctx,input})=>{
      ctx.c?.header("Cache-Control","private, no-store");
      const {selected,...message} = input;
      // Keep the bridge request compatible, but never return a response
      // that doesn't match the explicitly selected manifest and content.
      const file = await local("downloadAttachment",{...message,index:selected.index},attachmentData);
      const bytes = Buffer.from(file.base64,"base64");
      if (file.index !== selected.index || file.name !== selected.name || file.mime !== selected.mime ||
          file.size !== selected.size || bytes.toString("base64") !== file.base64 ||
          createHash("sha256").update(bytes).digest("hex") !== selected.sha256)
        throw new TRPCError({code:"BAD_GATEWAY",message:"ATTACHMENT_FORMAT"});
      return file;
    }),
  send: mailSend.input(z.object({
    account,
    to:z.email(), subject:z.string().trim().min(1).max(500).regex(/^[^\r\n]+$/),
    body:z.string().trim().min(1).max(50000), nonce:z.uuid(),
    messageId:z.string().regex(/^<[^\s<>]{1,900}>$/).optional(),
    attachments:uploads.optional(),
  })).mutation(async ({ctx,input}) => {
    const track = (result: {id: string}) => {
      void recordMailboxSend({ actorId: ctx.user.id, actorEmail: ctx.user.email, account: input.account,
        to: input.to, attachments: input.attachments?.length ?? 0 })
        .catch(() => console.warn("mailbox.send audit failed"));
      return result;
    };
    if (input.account !== "resend") {
      if (input.attachments?.length) {
        const capability = await local("attachmentCapability",{account:input.account},
          z.object({version:z.literal(1),fileBytes:z.int().positive().optional(),totalBytes:z.int().positive().optional()}));
        const sizes = input.attachments.map(file=>attachmentSize(file.base64));
        if (sizes.some(size=>size>(capability.fileBytes ?? MAILBOX_MIB)) ||
            sizes.reduce((sum,size)=>sum+size,0)>(capability.totalBytes ?? 2*MAILBOX_MIB)) {
          throw new TRPCError({code:"PAYLOAD_TOO_LARGE",message:"ATTACHMENT_BRIDGE_LIMIT"});
        }
      }
      return track(await local("send",input,z.object({id:z.uuid()})));
    }
    if (input.attachments?.length) throw new TRPCError({code:"BAD_REQUEST",message:"ATTACHMENT_FORMAT"});
    const {apiKey,from} = await mailboxPreferences();
    if (!from || /[\r\n]/.test(from)) throw new TRPCError({code:"BAD_REQUEST",message:"CONFIG"});
    return track(await request(resend + "/emails", apiKey, z.object({id:z.uuid()}), {
      from,to:[input.to],subject:input.subject,text:input.body,
      ...(input.messageId ? {headers:{"In-Reply-To":input.messageId, References:input.messageId}} : {}),
    },input.nonce));
  }),
});
