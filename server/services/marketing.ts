import { z } from "zod";
import { outboundFetch } from "../_core/fetch";
import { readIntegration } from "./integration-settings";

// Only pre-approved public copy. Never import customers, quotes or orders.
const campaigns = {
  greetings: ["İyi yıllar · Bonne année", "Semel Savunma vous souhaite une excellente année. Mutlu yıllar!"],
  news: ["Semel Savunma · Actualités", "Retrouvez nos actualités sur https://semelsavunma.com.tr/fr/blog"],
};
export const campaignInput = z.object({template:z.enum(["greetings","news"])}).strict();
export function broadcast(input: z.infer<typeof campaignInput>, segment: string) {
  const [subject,text] = campaigns[campaignInput.parse(input).template];
  return { segment_id:z.uuid().parse(segment), from:"Semel Savunma <news@news.semelsavunma.com.tr>",
    subject, html:"<p>"+text+'</p><a href="{{{RESEND_UNSUBSCRIBE_URL}}}">Désinscription / Abonelikten çık</a>', send:false };
}
export async function draftCampaign(input:z.infer<typeof campaignInput>) {
  const body = broadcast(input, process.env.MARKETING_SEGMENT_ID ?? "");
  const key = (await readIntegration("resend")).secret || process.env.RESEND_API_KEY;
  if (!key) throw new Error("Resend non configuré");
  const res = await outboundFetch("https://api.resend.com/broadcasts",{
    method:"POST",redirect:"error",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Resend — brouillon non confirmé");
  return z.object({id:z.string()}).parse(await res.json());
}
