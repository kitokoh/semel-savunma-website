import { auditLog } from "../../drizzle/schema";
import { db } from "../_core/db";

/** Records one real mailbox send for communication tracking. No body is stored. */
export async function recordMailboxSend(input: {
  actorId: string;
  actorEmail?: string | null;
  account: string;
  to: string;
  attachments: number;
}) {
  await db.insert(auditLog).values({
    actorId: input.actorId,
    actorEmail: input.actorEmail ?? null,
    action: "mailbox.send",
    entity: "mailbox",
    entityId: input.account,
    after: { to: input.to, attachments: input.attachments },
  });
}
