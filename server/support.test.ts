import { beforeEach, expect, it, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { supportRouter } from "./support";

const mock = vi.hoisted(() => ({
  line: vi.fn(), review: vi.fn(), save:vi.fn(), update:vi.fn(),
  adminPush:vi.fn(), clientPush:vi.fn(), recipient:vi.fn(),
}));
vi.mock("./services/fcm",()=>({
  sendPushToAdmins:mock.adminPush,
  sendPushToUser:mock.clientPush,
  supportReplyContent:(itemId:string)=>({data:{kind:"support_reply",itemId}}),
}));
vi.mock("./db",()=>({createProductReview:mock.review}));
vi.mock("./_core/db",()=>({
  isUniqueViolation:()=>false,
  db:{
    select:()=>({from:()=>({innerJoin:()=>({
      where:()=>({limit:mock.line}),
      innerJoin:()=>({where:()=>({limit:mock.recipient})}),
    })})}),
    insert:()=>({values:mock.save}),
    update:()=>({set:mock.update}),
  },
}));
const itemId="12345678-1234-4123-8123-123456789abc";
const payload={itemId,message:"Conforme à la description"};
function caller(role:string|null="user"){
  return supportRouter.createCaller({user:role?{role,id:"owner",email:"buyer@example.org"}:null} as AppContext);
}
beforeEach(()=>{
  vi.clearAllMocks();
  mock.line.mockResolvedValue([{status:"delivered",item:{productId:"product",quantity:2}}]);
  mock.review.mockResolvedValue({id:"review"});
  mock.save.mockReturnValue({returning:async()=>[{id:"ticket"}]});
  mock.update.mockReturnValue({where:()=>({returning:async()=>[{id:"ticket",itemId}]})});
  mock.recipient.mockResolvedValue([{id:"customer",locale:"fr"}]);
  mock.adminPush.mockResolvedValue({sent:1});
  mock.clientPush.mockResolvedValue({sent:1});
});
it("requires a session and reserves the inbox and decisions for admins",async()=>{
  await expect(caller(null).submit({...payload,kind:"private"})).rejects.toMatchObject({code:"UNAUTHORIZED"});
  await expect(caller().inbox({page:0})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller().respond({id:itemId,status:"approved",reply:"ok"})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("admin").respond({id:itemId,status:"approved",reply:"ok"})).resolves.toEqual({id:"ticket"});
  expect(mock.clientPush).toHaveBeenCalledWith("customer",{data:{kind:"support_reply",itemId}});
});
it("does not lose saved messages or replies when push delivery fails",async()=>{
  mock.adminPush.mockRejectedValueOnce(new Error("offline"));
  await expect(caller().submit({...payload,kind:"private"})).resolves.toEqual({id:"ticket"});
  expect(JSON.stringify(mock.adminPush.mock.calls)).not.toContain(payload.message);
  mock.clientPush.mockRejectedValueOnce(new Error("offline"));
  await expect(caller("admin").respond({id:itemId,status:"processing",reply:"confidentiel"})).resolves.toEqual({id:"ticket"});
  expect(JSON.stringify(mock.clientPush.mock.calls)).not.toContain("confidentiel");
});
it("rejects a line missing from the account",async()=>{
  mock.line.mockResolvedValueOnce([]);
  await expect(caller().submit({...payload,kind:"private"})).rejects.toMatchObject({code:"NOT_FOUND"});
  expect(mock.save).not.toHaveBeenCalled();
});
it("keeps private messages and returns out of the public catalogue",async()=>{
  await caller().submit({...payload,kind:"private"});
  await caller().submit({...payload,kind:"return",quantity:2});
  expect(mock.save).toHaveBeenCalledWith({...payload,kind:"private",quantity:null});
  expect(mock.save).toHaveBeenCalledWith({...payload,kind:"return",quantity:2});
  expect(mock.review).not.toHaveBeenCalled();
});
it("uses the ordered product and a generic public author",async()=>{
  await caller().submit({...payload,kind:"public",rating:2});
  expect(mock.review).toHaveBeenCalledWith(expect.objectContaining({rating:2,productId:"product",authorName:"Client Semel",body:payload.message}));
  expect(mock.save).not.toHaveBeenCalled();
});
it("rejects excess quantities, empty messages and unshipped reviews",async()=>{
  await expect(caller().submit({...payload,kind:"return",quantity:3})).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(caller().submit({...payload,kind:"private",message:"   "})).rejects.toMatchObject({code:"BAD_REQUEST"});
  mock.line.mockResolvedValueOnce([{status:"production",item:{quantity:2}}]);
  await expect(caller().submit({...payload,kind:"public",rating:5})).rejects.toMatchObject({code:"BAD_REQUEST"});
  expect(mock.save).not.toHaveBeenCalled();
  expect(mock.review).not.toHaveBeenCalled();
});
