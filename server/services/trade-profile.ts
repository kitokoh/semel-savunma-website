import { z } from "zod";
import jpeg from "jpeg-js";
import { TRPCError } from "@trpc/server";
import { COMPANY } from "../../client/src/content/legal";
import {
  companyFields,
  type MarkChoices,
  type Signer,
  type SigningImages,
  type TradeDocType,
  type TradeProfile,
} from "@shared/documentCopy";
import { readIntegration, saveIntegration } from "./integration-settings";
import { writeAudit } from "../db";

const image = z
  .string()
  .max(175000)
  .regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/)
  .optional();
export const signingImages = z.object({ signature: image, stamp: image }).strict();
export const markChoices = z.object({ signature: z.boolean(), stamp: z.boolean(), request: z.boolean() }).strict();
/** Activation du cachet/signature par type de document (#200) ; absente = défaut global du signataire. */
export const docType = z.enum(["quotation", "proforma", "invoice", "packing"]);
export const privateProfile = signingImages.extend({
  name: z.string().trim().max(90),
  position: z.string().trim().max(80),
  defaults: markChoices,
  byType: z.partialRecord(docType, markChoices).optional(),
});
export const tradeInput = z
  .object({
    legalName: z.string().trim().min(1).max(160),
    logo: image,
    address: z.string().trim().min(1).max(240),
    country: z.string().trim().min(1).max(70),
    email: z.string().trim().email().max(110),
    phone: z.string().trim().max(32),
    taxOffice: z.string().trim().max(60),
    taxNumber: z.string().trim().max(30),
    ncage: z.string().trim().max(12),
    origin: z.string().trim().max(70),
    incoterm: z.string().trim().max(120),
    payment: z.string().trim().max(250),
    bank: z.string().trim().max(160),
    beneficiary: z.string().trim().max(160),
    iban: z.string().trim().max(48),
    swift: z.string().trim().max(20),
    notes: z.string().trim().max(750),
  })
  .strict();

function normalizeMark(value?: string) {
  if (!value) return;
  try {
    const bytes = Buffer.from(value.split(",")[1], "base64");
    if (bytes[0] !== 255 || bytes[1] !== 216) throw Error();
    const raw = jpeg.decode(bytes, {
      useTArray: true,
      maxMemoryUsageInMB: 16,
      maxResolutionInMP: 0.3,
      tolerantDecoding: false,
    });
    if (raw.width > 800 || raw.height > 400 || raw.width < 4 || raw.height < 4) throw Error();
    const clean = jpeg.encode(raw, 88).data;
    if (clean.length > 125000) throw Error();
    return "data:image/jpeg;base64," + clean.toString("base64");
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid signature or stamp image." });
  }
}
export function normalizeMarks(images: SigningImages) {
  return { signature: normalizeMark(images.signature), stamp: normalizeMark(images.stamp) };
}

const empty: Signer = { name: "", position: "", defaults: { signature: false, stamp: false, request: false } };
const company: TradeProfile = Object.fromEntries(
  companyFields.map((key) => [
    key,
    key === "country" ? "Türkiye" : key in COMPANY ? COMPANY[key as keyof typeof COMPANY] : "",
  ]),
) as TradeProfile;
export async function readTradeCompany() {
  const row = await readIntegration("trade.company");
  return row.secret ? tradeInput.parse(JSON.parse(row.secret)) : company;
}
export async function readOwnSigner(owner: string): Promise<Signer> {
  const row = await readIntegration(`trade.signer.${owner}`);
  return row.secret ? privateProfile.parse(JSON.parse(row.secret)) : empty;
}
export async function saveOwnSigner(owner: string, profile: Signer) {
  const verified = privateProfile.parse(profile);
  const images = normalizeMarks(verified);
  await saveIntegration({
    provider: `trade.signer.${owner}`,
    updatedBy: owner,
    settings: {},
    secret: JSON.stringify({ ...verified, ...images }),
  });
  await writeAudit({actorId:owner,action:"trade.signer_saved",entity:"trade_profile",entityId:owner,
    after:{signature:Boolean(images.signature),stamp:Boolean(images.stamp),defaults:verified.defaults,byType:Object.keys(verified.byType??{})}});
  return { ok: true };
}
export async function saveTradeCompany(owner: string, profile: TradeProfile) {
  const validated=tradeInput.parse(profile);
  const logo=normalizeMark(validated.logo);
  await saveIntegration({
    provider: "trade.company",
    updatedBy: owner,
    settings: {},
    secret: JSON.stringify({...validated,logo}),
  });
  await writeAudit({actorId:owner,action:"trade.company_saved",entity:"trade_profile",entityId:owner,
    after:{customLogo:Boolean(logo),bankConfigured:Boolean(validated.bank||validated.iban)}});
  return { ok: true };
}

export function selectMarks(signer: Signer, choices?: MarkChoices, type?: TradeDocType) {
  // Priorité : choix explicite à l'émission > défaut du type de document > défaut global.
  const resolved = choices ?? (type ? signer.byType?.[type] : undefined) ?? signer.defaults;
  const signature = resolved.signature ? signer.signature : undefined;
  const stamp = resolved.stamp ? signer.stamp : undefined;
  return {
    request: resolved.request,
    signatory: signature || stamp ? { name: signer.name, position: signer.position, signature, stamp } : undefined,
  };
}
export async function documentProfile(owner: string, choices?: MarkChoices, type?: TradeDocType) {
  const [company, signer] = await Promise.all([readTradeCompany(), readOwnSigner(owner)]);
  return { company, ...selectMarks(signer, choices, type) };
}
