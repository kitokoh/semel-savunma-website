import { desc, eq, and, isNotNull } from "drizzle-orm";
import { db } from "../_core/db";
import { users, orders, orderEvents, orderDocuments, quoteRequests, returnRequests } from "../../drizzle/schema";

export async function activity(user: {id:string; role:string; email?:string|null}) {
  const admin = user.role === "admin";
  const owner = admin ? undefined : eq(orders.userId, user.id);
  const groups: Promise<{kind:string; at:Date|null; ref?:string}[]>[] = [];
  function add(kind:string, query:PromiseLike<{at:Date|null; ref?:string}[]>) {
    groups.push(Promise.resolve(query).then(rows => rows.map(r => ({...r,kind}))));
  }
  if (admin) {
    add("account", db.select({at:users.createdAt}).from(users).orderBy(desc(users.createdAt)).limit(20));
    add("request", db.select({at:quoteRequests.createdAt}).from(quoteRequests).orderBy(desc(quoteRequests.createdAt)).limit(20));
    add("return", db.select({at:returnRequests.createdAt}).from(returnRequests).orderBy(desc(returnRequests.createdAt)).limit(20));
    add("order", db.select({at:orders.createdAt,ref:orders.reference}).from(orders).orderBy(desc(orders.createdAt)).limit(20));
  } else if (user.email) {
    add("offer", db.select({at:quoteRequests.quotationSentAt}).from(quoteRequests)
      .where(and(eq(quoteRequests.email,user.email),isNotNull(quoteRequests.quotationSentAt)))
      .orderBy(desc(quoteRequests.quotationSentAt)).limit(20));
  }
  if (!admin) add("status",db.select({at:orderEvents.createdAt,ref:orders.reference}).from(orderEvents)
    .innerJoin(orders,eq(orders.id,orderEvents.orderId)).where(owner).orderBy(desc(orderEvents.createdAt)).limit(20));
  add("file",db.select({at:orderDocuments.createdAt,ref:orders.reference}).from(orderDocuments)
    .innerJoin(orders,eq(orders.id,orderDocuments.orderId)).where(owner).orderBy(desc(orderDocuments.createdAt)).limit(20));
  return (await Promise.all(groups)).flat().flatMap(r=>r.at?[{...r,at:r.at.toISOString()}]:[])
    .sort((a,b)=>b.at.localeCompare(a.at)).slice(0,20);
}
