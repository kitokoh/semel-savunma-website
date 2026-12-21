import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { orderItems, orders, orderSupport, users } from "../drizzle/schema";
import { db, isUniqueViolation } from "./_core/db";
import { adminProcedure, protectedProcedure, router } from "./_core/trpc";
import { createProductReview } from "./db";
import { sendPushToAdmins, sendPushToUser, supportReplyContent } from "./services/fcm";

const base = z.object({ itemId: z.uuid(), message: z.string().trim().min(1).max(2000) });
const request = z.discriminatedUnion("kind", [
  base.extend({ kind: z.literal("private") }),
  base.extend({ kind: z.literal("return"), quantity: z.number().int().positive() }),
  base.extend({ kind: z.literal("public"), rating: z.number().int().min(1).max(5) }),
]);

export const supportRouter = router({
  mine: protectedProcedure.input(z.object({ orderId: z.uuid() })).query(({ctx,input}) =>
    db.select({ ticket: orderSupport }).from(orderSupport)
      .innerJoin(orderItems, eq(orderItems.id, orderSupport.itemId))
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orders.id, input.orderId), eq(orders.userId, ctx.user.id)))
      .orderBy(desc(orderSupport.createdAt)).then(rows => rows.map(r => r.ticket))
  ),
  submit: protectedProcedure.input(request).mutation(async ({ctx,input}) => {
    const [line] = await db.select({ item: orderItems, status: orders.status })
      .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orderItems.id, input.itemId), eq(orders.userId, ctx.user.id))).limit(1);
    if (!line) throw new TRPCError({code:"NOT_FOUND", message:"Article introuvable."});
    if (input.kind !== "private" && !["shipped","delivered"].includes(line.status))
      throw new TRPCError({code:"BAD_REQUEST",message:"Article non expédié."});
    if (input.kind === "public") {
      if (!line.item.productId) throw new TRPCError({code:"NOT_FOUND",message:"Produit indisponible."});
      const review = await createProductReview({
        productId: line.item.productId, userId: ctx.user.id, email: ctx.user.email,
        authorName: "Client Semel", rating: input.rating, body: input.message,
      });
      return {id:review.id};
    }
    if (input.kind === "return" && input.quantity > line.item.quantity)
      throw new TRPCError({code:"BAD_REQUEST",message:"Quantité supérieure à la commande."});
    try {
      const [row] = await db.insert(orderSupport).values({
        itemId: input.itemId, kind:input.kind, message:input.message,
        quantity: input.kind === "return" ? input.quantity : null,
      }).returning({id:orderSupport.id});
      await sendPushToAdmins({
        title: "Semel",
        body: "Siparişler bölümünde yeni bir müşteri talebi var.",
        data: { kind: "support_request" },
      }).catch(() => undefined);
      return row;
    } catch (error) {
      if (isUniqueViolation(error)) throw new TRPCError({code:"CONFLICT",message:"Retour déjà demandé."});
      throw error;
    }
  }),
  inbox: adminProcedure.input(z.object({page:z.number().int().min(0).default(0)})).query(({input}) =>
    db.select({ticket:orderSupport,
      unread:sql<number>`(count(*) filter (where ${orderSupport.status} = 'new') over ())::int`,
      total:sql<number>`(count(*) over ())::int`,
      code:orderItems.productCode, reference:orders.reference,
      email:users.email,orderId:orders.id}).from(orderSupport)
      .innerJoin(orderItems,eq(orderItems.id,orderSupport.itemId))
      .innerJoin(orders,eq(orders.id,orderItems.orderId))
      .innerJoin(users,eq(users.id,orders.userId))
      .orderBy(desc(orderSupport.createdAt),desc(orderSupport.id)).limit(20).offset(input.page*20)
  ),
  respond: adminProcedure.input(z.object({
    id:z.uuid(), reply:z.string().trim().min(1).max(2000),
    status:z.enum(["processing","approved","declined","closed"]),
  })).mutation(async ({input}) => {
    const decision = input.status === "approved" || input.status === "declined";
    const [row] = await db.update(orderSupport).set({status:input.status,reply:input.reply,updatedAt:new Date()})
      .where(and(eq(orderSupport.id,input.id),decision ? eq(orderSupport.kind,"return") : undefined,
        // Only active requests may be processed. Keep the original decision on closed cases.
        inArray(orderSupport.status, ["new","processing"])))
      .returning({id:orderSupport.id, itemId:orderSupport.itemId});
    if (!row) throw new TRPCError({code:"CONFLICT",message:"Demande déjà traitée ou statut incorrect."});
    // The reply is already saved. Notification failures must not invite a
    // duplicate submission or expose the text on a phone's lock screen.
    try {
      const [customer] = await db.select({ id: users.id, locale: users.locale })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .innerJoin(users, eq(users.id, orders.userId))
        .where(eq(orderItems.id, row.itemId)).limit(1);
      if (customer) await sendPushToUser(customer.id, supportReplyContent(row.itemId, customer.locale));
    } catch {
      console.warn("[support] Notification de réponse indisponible.");
    }
    return {id: row.id};
  }),
});
