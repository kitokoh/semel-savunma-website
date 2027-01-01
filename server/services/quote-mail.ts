import { randomInt, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { RequestedPart } from "../../drizzle/schema";
import { db } from "../_core/db";
import { readStoredSettings } from "../cms";
import { dirOf, emailLabel, toEmailLocale } from "./email-i18n";
import { localReady, submitLocal, validPdf } from "./vds-mail";

type Archive = { number:string; recipient:string; subject:string; html:string; pdf_base64:string };
type Job = {
  fullName?:string; company?:string|null; country?:string|null; archived?:Archive|null;
  id:string; email:string; locale:string; year:number; items:RequestedPart[];
  stage:"receipt"|"reply"; attempts:number; handled:boolean;
};
type Price = {nsn?:string|null; partNumber?:string|null; id:string; amount:string; currency:string; minimum?:number; sample?:string|null};
type Delivery = typeof submitLocal;

export function quoteReplyDelayBounds(settings: Record<string, string>) {
  const min = Number(settings["commercial.quoteDelayMinMinutes"] ?? "5");
  const max = Number(settings["commercial.quoteDelayMaxMinutes"] ?? "10");
  const validMin = Number.isInteger(min) && min >= 1 && min <= 30 ? min : 5;
  const validMax = Number.isInteger(max) && max >= validMin && max <= 30 ? max : Math.max(validMin, 10);
  return { minSeconds: validMin * 60, maxSeconds: validMax * 60 };
}

const copy = {
  fr:["Votre demande de devis","Demande bien reçue","Merci pour votre demande. Nous vérifions les tarifs des pièces ci-dessous et vous répondrons dans ce fil.","Vos prix","Voici les prix unitaires et les montants pour les quantités demandées. Le transport et les taxes restent à confirmer.","Vérification en cours","Nous devons encore vérifier certains tarifs. Un membre de notre équipe vous contactera dès que le devis sera prêt.","Prix unitaire","Montant","Total","Pour toute question, répondez à cet e-mail en conservant la référence."],
  en:["Your quotation request","Request received","Thank you for your request. We will check the prices for the parts below and reply in this thread.","Your prices","These unit prices and amounts cover the quantities requested. Shipping and taxes are subject to confirmation.","Price check in progress","We are checking the remaining prices. A member of our team will contact you as soon as your quotation is ready.","Unit price","Amount","Total","For questions, reply to this email and keep the reference."],
  tr:["Teklif talebiniz","Talebinizi aldık","Teşekkür ederiz. Aşağıdaki parçaların fiyatlarını kontrol edip bu yazışma üzerinden yanıtlayacağız.","Fiyat bilgileri","Talep ettiğiniz miktarlara ait birim fiyatlar ve tutarlar aşağıdadır. Nakliye ve vergiler ayrıca teyit edilecektir.","Fiyatlar kontrol ediliyor","Bazı fiyatları henüz teyit ediyoruz. Teklifiniz hazır olduğunda ekibimiz sizinle iletişime geçecek.","Birim fiyat","Tutar","Toplam","Sorularınız için referans numarasını koruyarak bu e-postayı yanıtlayabilirsiniz."],
  ar:["طلب عرض السعر","استلمنا طلبكم","شكرًا لكم. سنتحقق من أسعار القطع أدناه ونرد في هذه المراسلة.","أسعار القطع","فيما يلي أسعار الوحدات والمبالغ للكميات المطلوبة. سيتم تأكيد الشحن والضرائب لاحقًا.","جارٍ التحقق من الأسعار","ما زلنا نراجع بعض الأسعار. سيتواصل معكم أحد أعضاء فريقنا فور جاهزية العرض.","سعر الوحدة","المبلغ","الإجمالي","للاستفسار، يرجى الرد على هذا البريد مع الاحتفاظ بالرقم المرجعي."],
  ru:["Ваш запрос цен","Заявка получена","Спасибо за заявку. Мы проверим цены на эти детали и ответим в этой переписке.","Цены на детали","Указаны цены за единицу и суммы для запрошенных количеств. Доставка и налоги уточняются отдельно.","Уточняем цены","Нам нужно проверить ещё несколько цен. Сотрудник свяжется с вами, как только предложение будет готово.","Цена за единицу","Сумма","Итого","Если есть вопросы, ответьте на это письмо, сохранив номер заявки."],
  uk:["Ваш запит цін","Запит отримано","Дякуємо за запит. Ми перевіримо ціни на ці деталі й відповімо в цьому листуванні.","Ціни на деталі","Вказано ціни за одиницю та суми для запитаних кількостей. Доставку й податки уточнимо окремо.","Уточнюємо ціни","Нам потрібно перевірити ще кілька цін. Наш фахівець зв’яжеться з вами, щойно пропозиція буде готова.","Ціна за одиницю","Сума","Разом","Якщо маєте запитання, дайте відповідь на цей лист, зберігши номер запиту."],
} as const;

const html = (value:string) => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
function cents(amount:string) {
  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2,"0"));
}
export function quoteMessage(job:Job, prices:Price[]) {
  const locale = toEmailLocale(job.locale);
  const [subject,received,ack,offer,description,pending,wait,unit,amount,total,footer] = copy[locale];
  const ref = "DEV-" + job.year + "-" + job.id.slice(0,6).toUpperCase();
  const receipt = job.stage === "receipt";
  const revision = {
    fr:"Proforma · Révision 1", en:"Proforma · Revision 1", tr:"Proforma · Revizyon 1",
    ru:"Счёт-проформа · Редакция 1", uk:"Рахунок-проформа · Редакція 1", ar:"فاتورة أولية · المراجعة ١"
  }[locale];
  // The contact form accepts free text. Acknowledge only the generated
  // reference, never relay unverified names, links, messages or prices.
  if (!job.items.length) {
    const confirmation = {
      fr: "Merci pour votre message. Notre équipe va examiner votre demande et vous répondra par e-mail.",
      tr: "Mesajınız için teşekkür ederiz. Ekibimiz talebinizi inceleyip size e-posta ile yanıt verecek.",
      en: "Thank you for contacting us. Our team will review your request and reply by email.",
      ru: "Спасибо за обращение. Наша команда рассмотрит ваш запрос и ответит по электронной почте.",
      uk: "Дякуємо за звернення. Наша команда розгляне ваш запит і відповість електронною поштою.",
      ar: "شكرًا لتواصلك معنا. سيراجع فريقنا طلبك ويرد عليك عبر البريد الإلكتروني.",
    }[locale];
    return { result: "received", message: {
      to: [job.email], sales: true, subject: `${received} · ${ref}`,
      html: `<div lang="${locale}" dir="${dirOf(locale)}" style="max-width:600px;margin:auto;color:#162b49;font:15px/1.5 Arial,sans-serif">
        <div style="padding:18px;background:#102e59;color:white"><b>SEMEL SAVUNMA</b> · <span dir="ltr">${ref}</span></div>
        <div style="padding:18px;border:1px solid #dfe6ef"><h1 style="font-size:22px">${received}</h1>
        <p>${confirmation}</p><p style="color:#526579">${footer}</p></div></div>`,
      quoteThread: { id: job.id, stage: job.stage },
    } };
  }
  // The dated rate can override the product minimum. Below that threshold
  // require an explicit sample rate, otherwise hold the entire quote for review.
  const rates = new Map(prices.map(p => [p.id, p]));
  const byId = new Map<RequestedPart, Price>();
  for (const item of job.items) {
    const rate = rates.get(item.id);
    if (!rate) continue;
    const value = item.quantity < (rate.minimum ?? 1) ? rate.sample : rate.amount;
    if (value && /^\d{1,12}(?:\.\d{1,2})?$/.test(value) && cents(value) > 0n &&
      /^(EUR|TRY|USD|GBP)$/.test(rate.currency)) byId.set(item, { ...rate, amount: value });
  }
  const priced = !receipt && job.items.length > 0 && job.items.every(p=>byId.has(p));
  const sums = new Map<string,bigint>();
  const lines: import("./invoice-pdf").InvoiceLine[] = [];
  const money = (value:bigint,currency:string) => {
    const number = new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(value/100n);
    const sep = new Intl.NumberFormat(locale).formatToParts(1.1).find(p=>p.type==="decimal")?.value ?? ".";
    const fraction = new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(value%100n);
    return '<span dir="ltr">' + number + sep + fraction + " " + currency + '</span>';
  };
  const cell = 'style="padding:12px 6px;border-bottom:1px solid #dfe6ef;vertical-align:top;text-align:start"';
  const rows = job.items.map(item=>{
    let details = "";
    if (priced) {
      const price = byId.get(item)!;
      const each = cents(price.amount);
      const line = each*BigInt(item.quantity);
      lines.push({ productCode:item.code, productName:item.name, quantity:item.quantity,
        nsn:price.nsn, partNumber:price.partNumber,
        unitPrice:decimal(each)+" "+price.currency, lineTotal:decimal(line)+" "+price.currency });
      sums.set(price.currency,(sums.get(price.currency) ?? 0n)+line);
      details = `<td ${cell}>${money(each,price.currency)}</td><td ${cell}><b>${money(line,price.currency)}</b></td>`;
    }
    return `<tr><td ${cell}><b dir="ltr">${html(item.code)}</b><br>${html(item.name)}</td><td ${cell}>${item.quantity}</td>${details}</tr>`;
  }).join("");
  const headings = [emailLabel(locale,"productCode"),emailLabel(locale,"quantity"),...(priced ? [unit,amount] : [])];
  const body = `<div lang="${locale}" dir="${dirOf(locale)}" style="max-width:640px;margin:auto;color:#162b49;font:15px/1.5 Arial,sans-serif">
    <div style="padding:18px;background:#102e59;color:white"><b>SEMEL SAVUNMA</b> &nbsp; · &nbsp; <span dir="ltr">${ref}</span></div>
    <div style="padding:18px;border:1px solid #dfe6ef">
      <h1 style="font-size:22px;margin:0">${receipt ? received : priced ? offer : pending}</h1>
      ${priced ? '<p><b>'+revision+' · <span dir="ltr">'+proformaNumber(job)+'</span></b></p>' : ''}
      <p>${receipt ? ack : priced ? description : wait}</p>
      <table width="100%" style="border-collapse:collapse;font-size:13px;overflow-wrap:anywhere">
        <thead style="background:#eef4fa"><tr>${headings.map(h=>`<th ${cell}>${h}</th>`).join("")}</tr></thead>
        <tbody>${rows}</tbody></table>
      ${[...sums].map(([currency,value])=>`<p style="text-align:end;font-size:17px"><b>${total} · ${money(value,currency)}</b></p>`).join("")}
      <p style="font-size:13px;color:#526579">${footer}</p></div></div>`;
  const totals = [...sums].map(([currency,n])=>decimal(n)+" "+currency);
  const document = priced ? {
    reference:proformaNumber(job), status:"PROFORMA", locale, lines,
    customerName:job.fullName ?? null, customerEmail:job.email,
    customerCompany:job.company, customerCountry:job.country,
    date:new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Istanbul"}).format(new Date()),
    totalAmount:totals.length === 1 ? totals[0] : null,
    note:[revision,ref,description,...(totals.length>1 ? totals.map(v=>total+" · "+v) : [])].join("\n")
  } : undefined;
  return { document, result:receipt ? "receipt" : priced ? "priced" : "waiting",
    message:{to:[job.email], sales:true, subject:`${subject} · ${ref}`, html:body, quoteThread:{id:job.id,stage:job.stage}} };
}

function decimal(n:bigint) { return (n / 100n).toString()+"."+(n % 100n).toString().padStart(2,"0"); }
function proformaNumber(job:Job) {
  return "PF-DEV-"+job.year+"-"+job.id.replaceAll("-","").toUpperCase()+"-R1";
}

async function archivedReply(job:Job, document:import("./invoice-pdf").InvoiceData, subject:string, body:string, lease:string) {
  const { buildInvoicePdf } = await import("./invoice-pdf");
  const { readTradeCompany } = await import("./trade-profile");
  // Automated replies never borrow an operator's signature or stamp.
  const pdf = buildInvoicePdf({...document, company:await readTradeCompany()}).toString("base64");
  if (!validPdf(pdf)) throw new Error("Invalid proforma");
  const snapshot = { number:document.reference, recipient:job.email, subject, html:body, pdf_base64:pdf };
  const saved = await db.execute(sql`
    INSERT INTO quote_proforma_archive (quote_id,number,recipient,subject,html,pdf_base64)
    SELECT m.quote_id,${snapshot.number},q.email,${subject},${body},${pdf}
    FROM quote_mail_queue m JOIN quote_requests q ON q.id=m.quote_id
    WHERE m.quote_id=${job.id}::uuid AND m.lease=${lease}::uuid AND m.completed_at IS NULL
      AND q.email=${job.email} AND q.status NOT IN ('quoted','closed') AND q.quotation_sent_at IS NULL
    ON CONFLICT (quote_id) DO NOTHING RETURNING quote_id`);
  if (!saved.rows.length) throw new Error("Proforma already archived or claim lost");
  return snapshot;
}

function sendArchive(job:Job, file:Archive, deliver:Delivery) {
  if (file.recipient!==job.email || file.number!==proformaNumber(job) || !validPdf(file.pdf_base64))
    throw new Error("Mismatched proforma");
  return deliver({to:[job.email],sales:true,subject:file.subject,html:file.html,
    pdf:file.pdf_base64,pdfFilename:file.number+".pdf",quoteThread:{id:job.id,stage:"reply"}});
}

// Due times live in PostgreSQL. A short lease expires if the process is restarted.
// The transport times out after 15s. A retry reuses the same deterministic Message-ID.
export async function deliverNextQuote(id?:string, deliver:Delivery = submitLocal) {
  const lease = randomUUID();
  const claimed = await db.execute<Job>(sql`
    WITH candidate AS (
      SELECT quote_id FROM quote_mail_queue
      WHERE completed_at IS NULL AND due_at <= now()
      ${id ? sql`AND quote_id = ${id}::uuid` : sql``}
      ORDER BY due_at, quote_id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE quote_mail_queue m SET lease=${lease}::uuid, due_at=now()+interval '2 minutes', attempts=m.attempts+1
    FROM candidate c, quote_requests q WHERE m.quote_id=c.quote_id AND q.id=c.quote_id
    RETURNING q.id,q.email,q.locale,EXTRACT(year FROM q.created_at AT TIME ZONE 'UTC')::int AS year,
      m.items,m.stage,m.attempts,q.full_name AS "fullName",q.company,q.country,
      (SELECT to_jsonb(a) FROM quote_proforma_archive a WHERE a.quote_id=q.id) AS archived,
      (q.status IN ('quoted','closed') OR q.quotation_sent_at IS NOT NULL OR EXISTS (
        SELECT 1 FROM audit_log a WHERE a.entity='quote' AND a.entity_id=q.id::text
        AND a.action IN ('quote.reply','quote.proforma') AND a.after->>'accepted'='true'
      )) AS handled`);
  const job = claimed.rows[0];
  if (!job) return false;
  const owned = sql`quote_id=${job.id}::uuid AND lease=${lease}::uuid AND completed_at IS NULL`;
  if ((job.handled || !job.items.length) && job.stage === "reply") {
    await db.execute(sql`UPDATE quote_mail_queue SET completed_at=now(),result='handled',lease=null WHERE ${owned}`);
    return true;
  }
  let result;
  let delayBounds: ReturnType<typeof quoteReplyDelayBounds> | null = null;
  try {
    if (job.stage === "reply" && job.archived) {
      await sendArchive(job,job.archived,deliver);
      result = "priced";
    } else {
      delayBounds = job.stage === "receipt"
        ? quoteReplyDelayBounds(await readStoredSettings([
          "commercial.quoteDelayMinMinutes", "commercial.quoteDelayMaxMinutes",
        ]))
        : null;
      // Price only still-active products using today's commercial date in Türkiye.
      const prices = job.stage === "receipt" ? [] : (await db.execute<Price>(sql`
        SELECT DISTINCT ON (p.id) p.id,p.nsn,p.part_number AS "partNumber", pp.amount::text, pp.currency,
          coalesce(pp.min_qty, p.min_order_qty, 1) AS minimum, pp.sample_amount::text AS sample
        FROM products p JOIN product_prices pp ON pp.product_id=p.id
        WHERE p.active AND (p.id, p.code) IN (${sql.join(job.items.map(p=>sql`(${p.id}::uuid, ${p.code})`),sql`,`)})
          AND pp.valid_from <= (now() AT TIME ZONE 'Europe/Istanbul')::date
          AND (pp.valid_until IS NULL OR pp.valid_until >= (now() AT TIME ZONE 'Europe/Istanbul')::date)
        ORDER BY p.id,pp.valid_from DESC,pp.created_at DESC,pp.id`)).rows;
      const mail = quoteMessage(job, prices);
      result = mail.result;
      // Do not send a second customer email while even one requested line is
      // unpriced. Keep the durable job visible to the admin and recheck later;
      // the first receipt already told the customer the request was received.
      if (job.stage === "reply" && mail.result === "waiting") {
        await db.execute(sql`UPDATE quote_mail_queue SET lease=null,attempts=0,error_stage=null,
          result='waiting',due_at=now()+interval '1 minute' WHERE ${owned}`);
        return true;
      }
      if (mail.result === "priced") {
        if (!("document" in mail) || !mail.document) throw new Error("Missing proforma");
        const file = await archivedReply(job,mail.document,mail.message.subject,mail.message.html,lease);
        await sendArchive(job,file,deliver);
      } else {
        await deliver(mail.message);
      }
    }
  } catch {
    const failed = job.attempts >= 7;
    await db.execute(sql`UPDATE quote_mail_queue SET lease=null, error_stage=stage,
      due_at=now()+(${Math.min(1800,30*2**job.attempts)}::int * interval '1 second'),
      completed_at=CASE WHEN ${failed} THEN now() ELSE null END,
      result=CASE WHEN ${failed} THEN 'failed' ELSE null END WHERE ${owned}`);
    console.warn(failed ? "quote.mail.failed" : "quote.mail.retry", job.stage);
    return true;
  }
  if (result === "received") {
    await db.execute(sql`UPDATE quote_mail_queue SET receipt_at=now(),completed_at=now(),
      result='received',lease=null,error_stage=null WHERE ${owned}`);
  } else if (job.stage === "receipt") {
    const bounds = delayBounds ?? { minSeconds: 300, maxSeconds: 600 };
    await db.execute(sql`UPDATE quote_mail_queue SET stage='reply',attempts=0,lease=null,error_stage=null,
      receipt_at=now(),due_at=now()+(${randomInt(bounds.minSeconds,bounds.maxSeconds+1)}::int * interval '1 second') WHERE ${owned}`);
  } else {
    await db.execute(sql`UPDATE quote_mail_queue SET completed_at=now(),lease=null,error_stage=null,
      result=${result} WHERE ${owned}`);
  }
  return true;
}

let started = false;
let running = false;
async function drain() {
  if (running || !localReady()) return;
  running = true;
  try {
    for (let i=0; i<10; i++) if (!await deliverNextQuote()) break;
  } catch { console.warn("quote.mail.queue_unavailable"); }
  finally { running = false; }
}

export function startQuoteMailWorker() {
  if (started || process.env.NODE_ENV !== "production" || process.env.VDS_MAIL_ENABLED !== "true") return;
  started = true;
  void drain();
  setInterval(() => void drain(), 5000).unref();
}

export function kickQuoteMail(id:string) {
  if (localReady()) void deliverNextQuote(id).catch(()=>console.warn("quote.mail.queue_unavailable"));
}
