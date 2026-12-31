import {beforeEach,describe,it,expect,vi} from "vitest";
import {customerOrderTarget} from "./customer-order-target";
import {orderStepPushContent,orderInvoicePushContent,orderPackingListPushContent} from "./fcm";
const {limit}=vi.hoisted(()=>({limit:vi.fn()}));
vi.mock("../_core/db",()=>({db:{select:()=>({from:()=>({where:()=>({limit})})})}}));
describe("customer-order notification namespace",()=>{
  beforeEach(()=>{ limit.mockReset(); });
  it("prefers an explicitly linked dossier for the same recipient",async()=>{
    limit.mockResolvedValue([{id:"case",email:" TEST@example.test "}]);
    const target=await customerOrderTarget("ref","test@example.test");
    expect(target).toEqual({dossierId:"case"});
    expect(orderPackingListPushContent({reference:"r",number:"n",partnerName:"p",...target}).data)
      .toEqual({kind:"order_packing_list",reference:"r",number:"n",dossierId:"case"});
  });
  it.each([{rows:[]},{rows:[{id:"case",email:"other@example.test"}]}])("never guesses a link using the order id %#",async({rows})=>{
    limit.mockResolvedValue(rows);
    const target=await customerOrderTarget("ref","test@example.test");
    expect(target).toEqual({customerOrderId:"ref"});
    expect(orderStepPushContent({reference:"r",step:"offer",...target}).data)
      .toEqual({kind:"order_step",step:"offer",reference:"r",customerOrderId:"ref"});
    const data=orderInvoicePushContent({reference:"r",number:"n",amount:"1",currency:"EUR",uuid:"x",issueDate:"2026-12-31",...target}).data;
    expect(data).toHaveProperty("customerOrderId","ref");
    expect(data).not.toHaveProperty("orderId");
  });
  it("does not retry an already sent document when a target lookup fails",async()=>{
    limit.mockRejectedValue(new Error("offline"));
    expect(await customerOrderTarget("ref","test@example.test")).toEqual({customerOrderId:"ref"});
  });
});
