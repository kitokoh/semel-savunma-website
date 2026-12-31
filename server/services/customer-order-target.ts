import { eq } from "drizzle-orm";
import { commercialDossiers } from "../../drizzle/schema";
import { db } from "../_core/db";

/** Customer orders and commercial orders have separate identifiers. Prefer
 * the linked dossier only when its recipient still matches the source. */
export async function customerOrderTarget(id:string, email:string) {
  try {
    const [row] = await db.select({id:commercialDossiers.id, email:commercialDossiers.customerEmail})
      .from(commercialDossiers).where(eq(commercialDossiers.legacyCustomerOrderId,id)).limit(1);
    if (row?.email && email && row.email.trim().toLowerCase()===email.trim().toLowerCase())
      return { dossierId:row.id } as const;
  } catch {
    // A routing lookup must not make a successfully delivered document retry.
  }
  return {customerOrderId:id} as const;
}
