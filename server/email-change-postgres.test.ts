import { expect, it, describe } from "vitest";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "./_core/db";
import { users, authSessions, emailChangeRequests } from "../drizzle/schema";
import { requestEmailChange, confirmEmailChange, cancelEmailChangeRequest } from "./services/email-change";
import { emailChangeOrigin, emailChangeConfirmUrl } from "./email-change-origin";

it("never takes a public confirmation link from a request host", () => {
  for (const isProduction of [false,true]) {
    expect(emailChangeOrigin({requestOrigin:"https://elsewhere.invalid",isProduction})).toBe("https://semelsavunma.com");
  }
  expect(emailChangeConfirmUrl(emailChangeOrigin({requestOrigin:"http://localhost:3110",isProduction:false}),"abc"))
    .toBe("http://localhost:3110/login#email-change=abc");
});
function isolated() {
  try {
    const u = new URL(process.env.DATABASE_URL ?? "");
    return process.env.SEMEL_AUTH_SESSION_TEST==="1" && process.env.VDS_MAIL_ENABLED==="false"
      && u.hostname==="127.0.0.1" && u.pathname==="/semel_auth_session_test";
  } catch { return false; }
}
const mail = () => randomUUID()+"@example.invalid";
async function account() {
  const [user]=await db.insert(users).values({email:mail()}).returning();
  await db.insert(authSessions).values([1,2].map(()=>({id:randomUUID(),userId:user.id,expiresAt:new Date(Date.now()+3600000)})));
  return {userId:user.id,currentEmail:user.email,recentAuth:true};
}
async function request(user:Awaited<ReturnType<typeof account>>,newEmail=mail(),now=new Date()) {
  const result=await requestEmailChange({...user,newEmail,confirmEmail:newEmail,now});
  if(!result.ok) throw new Error(result.reason);
  return {...result,userId:user.userId};
}
describe.skipIf(!isolated())("email-change on isolated PostgreSQL",()=>{
  it("two confirmations in the same millisecond win exactly once, including competing targets",async()=>{
    const user=await account();
    const old=await request(user,mail(),new Date(Date.now()-120000));
    const link=await request(user);
    const now=new Date();
    const results=await Promise.all([link,link,old].map(x=>confirmEmailChange({...x,now})));
    expect(results.filter(r=>r.ok)).toHaveLength(1);
    expect(results.find(r=>r.ok)).toMatchObject({revokedSessions:2});
    const requests=await db.select().from(emailChangeRequests).where(eq(emailChangeRequests.userId,user.userId));
    expect(requests.filter(r=>r.usedAt)).toHaveLength(1);
    expect(requests.filter(r=>r.cancelledAt)).toHaveLength(1);
    const [row]=await db.select().from(users).where(eq(users.id,user.userId));
    expect(row.email).toBe(requests.find(r=>r.usedAt)?.targetEmail);
  });
  it("rejects wrong accounts, cancellation, expiry and a stale original address",async()=>{
    const a=await account(), b=await account();
    const link=await request(a,mail(),new Date(Date.now()-120000));
    expect(await confirmEmailChange({...link,userId:b.userId})).toMatchObject({reason:"wrong-account"});
    await cancelEmailChangeRequest(link);
    expect(await confirmEmailChange(link)).toMatchObject({reason:"cancelled"});
    const retry=await request(a,link.targetEmail);
    await db.update(users).set({email:mail()}).where(eq(users.id,a.userId));
    expect((await confirmEmailChange(retry)).ok).toBe(false);
    const stale=await request(b,mail(),new Date(Date.now()-3600000));
    expect(await confirmEmailChange(stale)).toMatchObject({reason:"expired"});
    expect(await request(b,stale.targetEmail)).toMatchObject({ok:true});
  });
  it("rolls back the token and address on session failure, then permits retry",async()=>{
    const a=await account(),link=await request(a);
    await db.execute(sql.raw("ALTER TABLE auth_sessions ADD CONSTRAINT qa_fail_revoke CHECK (user_id <> '"+a.userId+"'::uuid OR revoked_at IS NULL)"));
    try {
      await expect(confirmEmailChange(link)).rejects.toThrow();
      const [user]=await db.select().from(users).where(eq(users.id,a.userId));
      expect(user.email).toBe(a.currentEmail);
      const [row]=await db.select().from(emailChangeRequests).where(eq(emailChangeRequests.id,link.requestId));
      expect(row.usedAt).toBeNull();
      expect(row.confirmationId).toBeNull();
    } finally {
      await db.execute(sql.raw("ALTER TABLE auth_sessions DROP CONSTRAINT qa_fail_revoke"));
    }
    expect(await confirmEmailChange(link)).toMatchObject({ok:true,revokedSessions:2});
  });
});
