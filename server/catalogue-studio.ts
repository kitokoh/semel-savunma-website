import { createHash, randomUUID } from "node:crypto";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { atomic, db, isUniqueViolation } from "./_core/db";
import { adminProcedure, router } from "./_core/trpc";
import { auditLog, media, mediaBlobs, products } from "../drizzle/schema";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import { readIntegration, saveIntegration } from "./services/integration-settings";
import { classifyLookup, decodePhoto, families, models, nameFields, nsn, photo, prepareCataloguePhoto, references } from "./services/catalogue-photo";
import { invalidateSitemapCache } from "./seo";
import { uniformiserVisuel } from "./visuel-service";
import { FAMILY_VISUALS, familyVisualKey, isFamilyVisual } from "../shared/catalogue-visuals";
import { displayPhoto } from "./catalogue-photos";
import { canActivateProduct } from "../shared/product-translations";

const provider="catalogue.openai" as const;
const template=z.enum(["semel","compact","technical"]);
const spec=z.string().trim().max(2000).optional();
const descriptions=z.object({specTr:spec,specFr:spec,specAr:spec,specEn:spec,specUk:spec,specRu:spec});
const item=nameFields.extend({ nsn, id:z.uuid().nullable(), category:families, ...descriptions.shape });
const photoRequest=z.object({image:photo,items:z.array(item).min(1).max(2),approved:z.literal(true)})
  .refine(x=>new Set(x.items.map(i=>i.nsn)).size===x.items.length);
const fail=():never=>{throw new TRPCError({code:"CONFLICT",message:"REVIEW_CATALOGUE"})};
const numbers=(s:string)=>s.replace(/[-.\s]/g,"");
function labelNSN(value:string|null) {
  const parsed=nsn.safeParse(value?numbers(value):"");
  return parsed.success?parsed.data:"";
}
const productFields={id:products.id,code:products.code,nsn:products.nsn,stockCode:products.stockCode,
  nameTr:products.nameTr,nameFr:products.nameFr,nameEn:products.nameEn,nameAr:products.nameAr,
  nameUk:products.nameUk,nameRu:products.nameRu,category:products.category,active:products.active,imageKey:products.imageKey};

export async function studioMatches(codes:string[]) {
  const compact=codes.map(numbers);
  const result=await db.select(productFields).from(products).where(or(
    inArray(sql<string>`regexp_replace(${products.nsn}, '[^0-9]', '', 'g')`, compact),
    inArray(products.code,[...codes,...compact]),inArray(products.stockCode,[...codes,...compact])
  ));
  return codes.map(n=>{
    const matches=result.filter(p=>(!!p.nsn&&p.nsn.replace(/[^0-9]/g,"")===numbers(n))||[p.code,p.stockCode].some(c=>c&&numbers(c)===numbers(n)))
      .map(p=>({...displayPhoto(p),hasStoredPhoto:!!p.imageKey?.trim()&&!isFamilyVisual(p.imageKey),available:p.active && (!p.nsn || numbers(p.nsn)===numbers(n))}));
    // Une correspondance ambiguë n'est jamais présélectionnée (#148).
    const classified=classifyLookup(n,matches);
    return {nsn:n,matches,ambiguous:classified.ambiguous,needsChoice:classified.needsChoice};
  });
}

// A single atomic batch across both drivers. No update to an existing product's
// names, stock, prices or cover. An empty gallery is filled only once.
export async function publishStudioPhoto(input:z.infer<typeof photoRequest>, actor:{id:string;email:string}) {
  const decoded=decodePhoto(input.image);
  const hash=createHash("sha256").update(decoded.bytes).digest("hex");
  const rows=await studioMatches(input.items.map(x=>x.nsn));
  const plans=input.items.map((part,index)=>{
    const matches=rows[index].matches;
    const existing=matches.find(p=>p.id===part.id&&p.available);
    if(part.id ? !existing : matches.length || !part.nameTr || !part.nameFr || !part.nameAr || !canActivateProduct(part)) fail();
    const code=existing?.code??numbers(part.nsn);
    const folder="produit-"+(existing?.stockCode??code);
    const filename="semel-"+numbers(part.nsn)+"-"+hash.slice(0,12)+"."+decoded.ext;
    const storageKey="cms/"+hash.slice(0,16)+"-"+filename;
    const id=randomUUID();
    return {part,existing,code,folder,filename,storageKey,id,productId:existing?.id??randomUUID(),url:"/media/"+id};
  });
  if(new Set(plans.map(p=>p.folder)).size!==plans.length) fail();
  const owners=await db.select({id:products.id,folder:sql<string>`'produit-'||coalesce(stock_code,code)`}).from(products)
    .where(inArray(sql<string>`'produit-'||coalesce(stock_code,code)`,plans.map(p=>p.folder)));
  if(owners.some(o=>!plans.some(p=>p.productId===o.id&&p.folder===o.folder)))fail();
  const attached=await db.select({key:media.storageKey,folder:media.folder}).from(media)
    .where(inArray(media.storageKey,plans.map(p=>p.storageKey)));
  if(attached.some(a=>!plans.some(p=>p.existing&&p.storageKey===a.key&&p.folder===a.folder)))fail();
  const pending=plans.filter(p=>!attached.some(a=>a.key===p.storageKey));
  if(pending.length) {
    try {
      await atomic(d=>[
        d.insert(auditLog).values({actorId:actor.id,actorEmail:actor.email,action:"catalogue.photo",
          entity:"product",after:{codes:pending.map(p=>p.code),digest:hash}}),
        ...pending.flatMap(p=>{
          const {id,productId,existing,code,part,url,filename,folder,storageKey}=p;
          const names=nameFields.parse(part);
          return [
            d.insert(media).values({id,storageKey,url,filename,folder,contentType:decoded.type,
              size:decoded.bytes.length,uploadedBy:actor.id,altTr:names.nameTr,altFr:names.nameFr,
              altEn:names.nameEn,altUk:names.nameUk,altRu:names.nameRu,altAr:names.nameAr}),
            d.insert(mediaBlobs).values({mediaId:id,contentType:decoded.type,dataBase64:decoded.base64}),
            ...(existing ? (existing.hasStoredPhoto ? [] : [d.update(products).set({imageKey:url,updatedAt:new Date()})
              .where(and(eq(products.id,productId),eq(products.active,true),or(sql`nullif(btrim(${products.imageKey}),'') is null`, inArray(products.imageKey,FAMILY_VISUALS.map(f=>familyVisualKey(f)!)))))])
              : [d.insert(products).values({id:productId,code,nsn:part.nsn,category:part.category,
                ...names,...descriptions.parse(part),imageKey:url,platform:"Diğer Ürünler",categorySlugs:["diger-urunler"],active:true})])
          ];
        })
      ] as const);
    }catch(e){
      if(isUniqueViolation(e))fail();
      throw new TRPCError({code:"INTERNAL_SERVER_ERROR",message:"SAVE_FAILED"});
    }
    invalidateSitemapCache();
  }
  return {codes:plans.map(p=>p.code),added:pending.length};
}

const active=new Set<string>();
const requests=new Map<string,number[]>();
async function withKey<T>(id:string,fn:(key:string,model:string)=>Promise<T>) {
  const now=Date.now(),times=(requests.get(id)??[]).filter(t=>now-t<600000);
  if(active.has(id)||times.length>=12) throw new TRPCError({code:"TOO_MANY_REQUESTS"});
  active.add(id);
  try {
    const c=await readIntegration(provider);
    if(!c.secret)throw new TRPCError({code:"PRECONDITION_FAILED",message:"KEY_REQUIRED"});
    requests.set(id,[...times,now]);
    return await fn(c.secret,c.settings.model);
  } finally {active.delete(id)}
}

export const catalogueStudio=router({
  status:adminProcedure.query(async({ctx})=>{
    const conf=await readIntegration(provider,{tolerateInvalidSecret:true});
    return {configured:!!conf.secret,canManage:isSuperAdmin(ctx.user.id),model:models.catch("gpt-image-2.5-flare").parse(conf.settings.model)};
  }),
  configure:superAdminProcedure.input(z.object({model:models,key:z.string().trim().regex(/^sk-[A-Za-z0-9_-]{16,500}$/).optional(),remove:z.boolean()}))
    .mutation(async({ctx,input})=>{
      const r=await saveIntegration({provider,settings:{model:input.model},secret:input.key,clearSecret:input.remove,updatedBy:ctx.user.id});
      return {configured:r.configured};
    }),
  lookup:adminProcedure.input(references).query(({input})=>studioMatches(input)),
  findProduct:adminProcedure.input(z.string().trim().min(2).max(90)).query(async({input})=>{
    const rows=await db.select(productFields).from(products)
      .where(and(eq(products.active,true),or(
        ...[products.code,products.stockCode,products.partNumber,products.barcode,products.nameTr,
          products.nameFr,products.nameEn,products.nameAr,products.nameRu,products.nameUk]
          .map(column=>sql`strpos(lower(${column}), lower(${input}::text))>0`)
      )))
      .orderBy(sql`case when lower(${products.code})=lower(${input}::text) then 0 else 1 end`,products.code)
      .limit(20);
    return rows.map(p=>({...displayPhoto(p),nsn:labelNSN(p.nsn),available:true}));
  }),
  prepare:adminProcedure.input(z.object({image:photo,codes:references,labels:z.boolean(),mode:z.enum(["local","ai"])}))
    .mutation(async({ctx,input})=>{
      const decoded=decodePhoto(input.image);
      if(input.mode==="local"){
        const result=await uniformiserVisuel({dataBase64:input.image,filename:"part."+decoded.ext});
        return {image:result.dataUrl,items:[]};
      }
      return withKey(ctx.user.id,(key,model)=>prepareCataloguePhoto(input,key,model));
    }),
  publish:adminProcedure.input(photoRequest).mutation(({input,ctx})=>publishStudioPhoto(input,ctx.user)),
  labels:adminProcedure.query(async()=> (await db.execute<{id:string;code:string;nsn:string;title:string;template:z.infer<typeof template>;lot:string|null;serial:string|null;location:string|null;barcode:string|null;qr:string|null;marginMm:number|null;widthMm:number|null;heightMm:number|null}>(
    sql`select id,code,nsn,title,template,lot,serial,location,barcode,qr,margin_mm as "marginMm",width_mm as "widthMm",height_mm as "heightMm" from catalogue_labels order by created_at desc limit 100`)).rows),
  saveLabel:adminProcedure.input(z.object({
    id:z.uuid(),nsn:z.union([nsn,z.literal("")]),template,
    // Champs optionnels : uniquement fournis par l'admin, jamais déduits.
    lot:z.string().trim().max(60).optional(),serial:z.string().trim().max(60).optional(),
    location:z.string().trim().max(60).optional(),barcode:z.string().trim().max(90).optional(),
    qr:z.string().trim().max(300).optional(),marginMm:z.number().int().min(0).max(10).optional(),
    // Dimensions personnalisées (#149) : bornées, les deux ensemble ou aucune.
    widthMm:z.number().int().min(20).max(300).optional(),heightMm:z.number().int().min(20).max(300).optional(),
  }).refine(v=>(v.widthMm==null)===(v.heightMm==null),{message:"Largeur et hauteur doivent être fournies ensemble."})).mutation(async({input,ctx})=>{
    const [row]=await db.select(productFields).from(products).where(eq(products.id,input.id));
    if(!row?.active||labelNSN(row.nsn)!==input.nsn)fail();
    await db.execute(sql`insert into catalogue_labels (product_id,code,nsn,title,template,lot,serial,location,barcode,qr,margin_mm,width_mm,height_mm,created_by)
      values (${row.id},${row.code},${input.nsn},${row.nameTr},${input.template},${input.lot||null},${input.serial||null},${input.location||null},${input.barcode||null},${input.qr||null},${input.marginMm??null},${input.widthMm??null},${input.heightMm??null},${ctx.user.id})`);
    return true;
  }),
  // Only a layout can be suggested. The model cannot change IDs or publish.
  layout:adminProcedure.input(z.string().trim().min(2).max(300)).mutation(({ctx,input})=>
    withKey(ctx.user.id,async key=>{
      try{
        const response=await fetch("https://api.openai.com/v1/chat/completions",{
          method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),
          headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
          body:JSON.stringify({model:"gpt-4.1-mini",temperature:0,max_tokens:30,messages:[
            {role:"system",content:"Choose one existing sticker layout. Answer just semel (default, 70x30), compact (small, 45x20) or technical (part code and name, 90x40)."},
            {role:"user",content:input}]})});
        if(!response.ok)throw new Error();
        return template.parse((await response.json()).choices[0].message.content.trim());
      }catch{throw new TRPCError({code:"BAD_GATEWAY",message:"LAYOUT_FAILED"})}
    })),
});
