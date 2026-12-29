import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { communicationSupports } from "../drizzle/schema";
import { db } from "./_core/db";
import { writeAudit } from "./db";

export type CommunicationSupportMeta = {
  id: string;
  title: string;
  category: string;
  filename: string;
  size: number;
  uploadedBy: string | null;
  createdAt: Date;
};

const metaColumns = {
  id: communicationSupports.id,
  title: communicationSupports.title,
  category: communicationSupports.category,
  filename: communicationSupports.filename,
  size: communicationSupports.size,
  uploadedBy: communicationSupports.uploadedBy,
  createdAt: communicationSupports.createdAt,
};

export async function listCommunicationSupports(input: { query?: string; category?: string } = {}) {
  const conditions: SQL[] = [];
  const query = input.query?.trim();
  const category = input.category?.trim();
  if (category) conditions.push(eq(communicationSupports.category, category));
  if (query) {
    const needle = `%${query}%`;
    const search = or(
      ilike(communicationSupports.title, needle),
      ilike(communicationSupports.category, needle),
      ilike(communicationSupports.filename, needle),
    );
    if (search) conditions.push(search);
  }
  return db
    .select(metaColumns)
    .from(communicationSupports)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(communicationSupports.createdAt))
    .limit(100);
}

export async function insertCommunicationSupport(input: {
  title: string;
  category: string;
  filename: string;
  size: number;
  pdfBase64: string;
  actor: { id: string; email: string | null };
}) {
  const [row] = await db.insert(communicationSupports).values({
    title: input.title,
    category: input.category,
    filename: input.filename,
    size: input.size,
    pdfBase64: input.pdfBase64,
    uploadedBy: input.actor.id,
  }).returning(metaColumns);
  await writeAudit({
    actorId: input.actor.id,
    actorEmail: input.actor.email,
    action: "communication_support.uploaded",
    entity: "communication_support",
    entityId: row?.id ?? null,
    after: { title: input.title, category: input.category, filename: input.filename, size: input.size },
  });
  return row;
}

export async function getCommunicationSupportFile(id: string) {
  const [row] = await db
    .select({ filename: communicationSupports.filename, pdfBase64: communicationSupports.pdfBase64 })
    .from(communicationSupports)
    .where(eq(communicationSupports.id, id))
    .limit(1);
  return row ?? null;
}

export async function deleteCommunicationSupport(id: string, actor: { id: string; email: string | null }) {
  const [row] = await db.delete(communicationSupports)
    .where(eq(communicationSupports.id, id))
    .returning(metaColumns);
  if (row) {
    await writeAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "communication_support.deleted",
      entity: "communication_support",
      entityId: row.id,
      before: { title: row.title, category: row.category, filename: row.filename, size: row.size },
    });
  }
  return row ?? null;
}
