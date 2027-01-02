import { createHash, createHmac, randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { sql } from "drizzle-orm";
import jpeg from "jpeg-js";
import { z } from "zod";
import {
  greetingsCampaignInput, greetingsConfirmationMatches, greetingsConfirmationPhrase,
  greetingsDefaultSender, greetingsLocale, planGreetingsRecipients, renderGreetingsMessage,
  type GreetingsCandidate, type GreetingsLocale,
} from "@shared/greetings-campaign";
import { db } from "../_core/db";
import { localReady, submitLocal } from "./vds-mail";

// Each preview is short-lived and specific to one authenticated operator, the
// exact text and artwork, the audience and the selected transport. No address
// list or reusable permission to send is issued to the browser.
const previewKey = randomBytes(32);
const batchSize = 5;
export const dispatchInput = greetingsCampaignInput.extend({
  campaignId: z.string().regex(/^voeux-20\d\d$/),
  scheduledFor: z.iso.datetime().optional(),
  image: z.string().max(380000).optional(),
  audience: z.discriminatedUnion("source", [
    z.strictObject({source:z.literal("subscribers")}),
    z.strictObject({source:z.literal("list"), id:z.uuid(), qualification:z.enum(["all","client","in_progress","prospect"])}),
    z.strictObject({source:z.literal("paste"), addresses:z.array(z.email().max(254)).min(1).max(500)}),
  ]),
});
export const approvedInput = dispatchInput.extend({
  signature: z.string().regex(/^[a-f0-9]{64}$/), expires: z.number().int().positive(),
  typed: z.string().min(1).max(200), offset:z.number().int().nonnegative().multipleOf(batchSize),
});
type Content = z.infer<typeof dispatchInput>;
type Approved = z.infer<typeof approvedInput>;
type Audience = Content["audience"];

function invalid(message:string):never {
  throw new TRPCError({code:"BAD_REQUEST",message});
}

export function sanitizeGreetingsImage(image?:string) {
  if (!image) return;
  if (!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > 380000) invalid("GREETINGS_IMAGE");
  try {
    const raw = jpeg.decode(Buffer.from(image,"base64"), {
      useTArray:true, maxResolutionInMP:1, maxMemoryUsageInMB:48, tolerantDecoding:false,
    });
    if (raw.width > 1200 || raw.height > 1200 || Math.min(raw.width,raw.height) < 8) invalid("GREETINGS_IMAGE");
    const clean=jpeg.encode(raw,85).data.toString("base64");
    if (clean.length <= 380000) return clean;
  } catch { /* Reject malformed files without exposing decoder diagnostics. */ }
  invalid("GREETINGS_IMAGE");
}

// A CRM label or a pasted address is just a filter. A stock-only subscription
// does not opt someone into greetings. Honor refusals across all lists.
export async function greetingsAudience(audience:Audience, single?:string):Promise<GreetingsCandidate[]> {
  const selection=audience.source==="paste"
    ? sql`lower(trim(n.email)) in (${sql.join(audience.addresses.map(e=>sql`${e.toLowerCase()}`),sql`,`)})`
    : audience.source==="list"
    ? sql`exists (select 1 from prospect_contacts p where p.campaign_id=${audience.id}::uuid
        and lower(trim(p.email))=lower(trim(n.email))
        and (${audience.qualification}='all' or p.qualification=${audience.qualification}))`
    : sql`true`;
  const result=await db.execute(sql`
    select n.email,n.locale,n.created_at,
      exists (select 1 from prospect_suppressions s where lower(trim(s.email))=lower(trim(n.email)))
      or exists (select 1 from prospect_contacts r where lower(trim(r.email))=lower(trim(n.email))
           and (r.qualification='do_not_contact' or r.reply_outcome='not_interested' or r.unsubscribed_at is not null))
      or exists (select 1 from stock_bulletin_opt_ins i where lower(trim(i.email))=lower(trim(n.email))
           and (i.excluded or i.unsubscribed_at is not null)) as refused
    from newsletter_subscribers n
    where ${single ? sql`lower(trim(n.email))=${single}` : sql`true`} and ${selection}
    order by n.created_at desc,n.id
  `);
  return result.rows.map(row=>({
    email:String(row.email),source:"newsletter",locale:greetingsLocale.safeParse(row.locale).data ?? "en",
    subscribed:true,consentAt:new Date(String(row.created_at)).toISOString(),
    consentSource:"newsletter",unsubscribedAt:null,refused:row.refused !== false,
  }));
}

export function deliveryKey(campaign:string, email:string, local:boolean) {
  // Stable reservation across requests, processes, retries and audience subsets.
  const s=createHash("sha256").update(JSON.stringify(["greetings",local,campaign,email.trim().toLowerCase()])).digest("hex");
  return [s.slice(0,8),s.slice(8,12),"8"+s.slice(13,16),"a"+s.slice(17,20),s.slice(20,32)].join("-");
}

function transport(): "vds" | "local" | "off" {
  if(!localReady()) return "off";
  if(process.env.NODE_ENV==="production" && process.env.VDS_MAIL_ENABLED==="true") return "vds";
  if(process.env.VDS_MAIL_ENABLED!=="true" && ["development","test"].includes(process.env.NODE_ENV ?? "")) return "local";
  return "off";
}

async function prepare(owner:string,content:Content,expires:number) {
  const sendAt=content.scheduledFor ? Date.parse(content.scheduledFor) : Date.now();
  if (content.scheduledFor && (sendAt<=Date.now() || sendAt-Date.now()>2*366*86400000)) invalid("GREETINGS_DATE");
  // Turkish business year, independent of the host's timezone.
  const year = new Date(sendAt+3*3600000).getUTCFullYear();
  if(content.campaignId!=="voeux-"+year)invalid("GREETINGS_YEAR");
  if(content.sender.address!==greetingsDefaultSender.address || content.sender.name!==greetingsDefaultSender.name)
    invalid("GREETINGS_SENDER");
  const image=sanitizeGreetingsImage(content.image);
  const recipients=planGreetingsRecipients(await greetingsAudience(content.audience));
  const eligible=recipients.eligible;
  const mode=transport();
  const signature=createHmac("sha256",previewKey)
    .update(JSON.stringify([owner,content,eligible,mode,expires])).digest("hex");
  const counts:Partial<Record<GreetingsLocale,number>>={};
  for(const item of eligible) counts[item.locale]=(counts[item.locale]??0)+1;
  const total=eligible.length;
  let requested=content.audience.source==="paste" ? new Set(content.audience.addresses.map(e=>e.toLowerCase())).size : recipients.deduplicated;
  if(content.audience.source==="list") {
    const a=content.audience;
    const volume=await db.execute(sql`SELECT count(distinct lower(btrim(email)))::int AS total
      FROM prospect_contacts WHERE campaign_id=${a.id}::uuid AND (${a.qualification}='all' OR qualification=${a.qualification})`);
    requested=Number(volume.rows[0].total);
  }
  const review={total,counts,excluded:Math.max(0,requested-total),mode:mode as ReturnType<typeof transport>,signature,expires,
    phrase:greetingsConfirmationPhrase(content.campaignId,total)};
  return {review,eligible,image};
}

export async function reviewGreetings(owner:string,content:Content) {
  return (await prepare(owner,content,Date.now()+15*60_000)).review;
}

export async function dispatchGreetings(owner:string,approved:Approved) {
  const {signature,expires,typed,offset,...content}=approved;
  if(expires<=Date.now()) invalid("GREETINGS_CHANGED");
  const {review,eligible,image}=await prepare(owner,content,expires);
  if(!review.total || offset>=review.total || review.signature!==signature ||
      !greetingsConfirmationMatches(typed,content.campaignId,review.total)) invalid("GREETINGS_CHANGED");
  if(review.mode==="off") invalid("GREETINGS_TRANSPORT_NOT_CONFIGURED");
  if(content.scheduledFor) {
    if(offset!==0)invalid("GREETINGS_OFFSET");
    const payload = {
      // A pasted selection needs no persistent address list.
      content: content.audience.source==="paste" ? {...content,audience:{source:"subscribers"}} : content,
      approvedKeys:eligible.map(consentKey),
    };
    const job=deliveryKey("schedule",signature,review.mode==="local");
    await db.execute(sql`INSERT INTO scheduled_greetings(id,owner_id,campaign,mode,due_at,payload,audience_count)
      VALUES(${job}::uuid,${owner}::uuid,${content.campaignId},${review.mode},${content.scheduledFor}::timestamptz,
        ${JSON.stringify(payload)}::jsonb,${eligible.length}) ON CONFLICT(id) DO NOTHING`);
    return {sent:0,skipped:0,uncertain:0,next:null,scheduled:job};
  }
  return sendBatch(content,eligible.slice(offset,offset+batchSize),image,review.mode,expires,
    offset+batchSize>=review.total ? null : offset+batchSize);
}

type Recipient = ReturnType<typeof planGreetingsRecipients>["eligible"][number];
function consentKey(row: Recipient) {
  return createHash("sha256").update(JSON.stringify([row.email,row.consentAt,row.locale])).digest("hex");
}

async function sendBatch(content:Content,eligible:Recipient[],image:ReturnType<typeof sanitizeGreetingsImage>,
  mode:"vds"|"local",expires:number,next:number|null,owner?:string) {
  let sent=0, skipped=0, uncertain=0;
  for(const row of eligible){
    if (transport()!==mode || Date.now()>=expires) invalid("GREETINGS_CHANGED");
    if(owner && !await authorized(owner))invalid("GREETINGS_OWNER");
    const current=planGreetingsRecipients(await greetingsAudience(content.audience,row.email)).eligible[0];
    if(!current || current.locale!==row.locale || current.consentAt!==row.consentAt) { skipped++; continue; }
    const key=deliveryKey(content.campaignId,row.email,mode==="local");
    const reservation=await db.execute(sql`
      insert into commercial_notifications (id,channel,template,locale,status,detail)
      values (${key}::uuid,'email',${content.campaignId},${row.locale},'sending',${mode})
      on conflict (id) do nothing returning id
    `);
    if (!reservation.rows.length) {
      const prior=await db.execute(sql`select status from commercial_notifications where id=${key}::uuid`);
      if(prior.rows[0]?.status==="sent") skipped++; else uncertain++;
      continue;
    }
    const rendered=renderGreetingsMessage(row.locale,content.messages[row.locale]);
    const artwork=image ? '<img src="cid:greetings@semel" alt="Semel Savunma" style="display:block;max-width:100%;height:auto;margin:0 0 18px">' : "";
    let delivered=false;
    try {
      await submitLocal({to:[row.email],replyTo:"contact@semelsavunma.com.tr",
        subject:rendered.subject,html:artwork+rendered.html,greetingJpeg:image});
      delivered=true;
    } catch { /* A timeout might follow acceptance. Do not retry automatically. */ }
    await db.execute(sql`update commercial_notifications set status=${delivered?"sent":"uncertain"} where id=${key}::uuid`);
    if(!delivered) { uncertain++; break; }
    sent++;
  }
  return {sent,skipped,uncertain,next:uncertain ? null : next};
}

async function authorized(owner:string) {
  if(!owner || owner!==process.env.SUPER_ADMIN_ID)return false;
  return (await db.execute(sql`SELECT 1 FROM users WHERE id=${owner}::uuid AND role='admin'`)).rows.length===1;
}

// Pausing mail must not hide approved jobs or prevent cancellation.
function schedulingScope() {
  return process.env.NODE_ENV==="production" ? "vds" : "local";
}

export async function scheduledOverview(owner:string) {
  return (await db.execute<{id:string;campaign:string;due:string;status:string;total:number;sent:number;skipped:number}>(sql`
    SELECT id,campaign,to_char(due_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS due,
           status,audience_count AS total,sent,skipped
    FROM scheduled_greetings WHERE owner_id=${owner}::uuid AND mode=${schedulingScope()}
    ORDER BY (status='pending') DESC, due_at DESC LIMIT 50`)).rows;
}

export async function cancelScheduled(owner:string,id:string) {
  const result=await db.execute(sql`UPDATE scheduled_greetings SET status='cancelled',payload=NULL,updated_at=now()
    WHERE id=${id}::uuid AND owner_id=${owner}::uuid AND mode=${schedulingScope()} AND status='pending' RETURNING id`);
  if(!result.rows.length)invalid("GREETINGS_CHANGED");
  return {ok:true};
}

// Never retry a possibly accepted message. Each recipient also has a unique annual reservation.
export async function runScheduledGreetings(now=new Date()){
  const mode=transport();
  if(mode==="off" || (mode==="local" && process.env.NODE_ENV!=="test"))return false;
  const stamp=now.toISOString();
  const [job]=(await db.execute<{id:string;owner_id:string;campaign:string;payload:unknown;audience_count:number}>(sql`
    UPDATE scheduled_greetings SET status='running',updated_at=now() WHERE id=(
      SELECT id FROM scheduled_greetings WHERE mode=${mode} AND status='pending' AND due_at<=${stamp}::timestamptz
      ORDER BY due_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
    ) RETURNING id,owner_id,campaign,payload,audience_count`)).rows;
  if(!job)return false;
  let sent=0,skipped=0,state="failed";
  try{
    const {content,approvedKeys}=z.strictObject({content:dispatchInput,approvedKeys:z.array(z.string().length(64))}).parse(job.payload);
    if(!content.scheduledFor || content.campaignId!==job.campaign || !await authorized(job.owner_id))return false;
    if(now.getTime()-Date.parse(content.scheduledFor)>86400000){state="expired";return false}
    const frozen=new Set(approvedKeys);
    const eligible=planGreetingsRecipients(await greetingsAudience(content.audience)).eligible.filter(r=>frozen.has(consentKey(r)));
    skipped=job.audience_count-eligible.length;
    const image=sanitizeGreetingsImage(content.image);
    state="uncertain";
    for(let i=0;i<eligible.length;i+=batchSize){
      const part=await sendBatch(content,eligible.slice(i,i+batchSize),image,mode,Date.now()+900000,null,job.owner_id);
      sent+=part.sent;skipped+=part.skipped;
      if(part.uncertain)return false;
    }
    state="sent";
    return true;
  }finally{
    await db.execute(sql`UPDATE scheduled_greetings SET status=${state},sent=${sent},skipped=${skipped},payload=NULL,updated_at=now()
      WHERE id=${job.id}::uuid AND status='running'`);
  }
}
