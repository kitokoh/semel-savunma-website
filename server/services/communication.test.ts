import { expect,it,vi } from "vitest";
import { prepareMail, validPdf, commercial, automatic } from "./vds-mail";
import { broadcast, draftCampaign } from "./marketing";
import { officeRecipient, sendDeskReply } from "./email";
import { outboundFetch } from "../_core/fetch";
vi.mock("../_core/fetch",()=>({outboundFetch:vi.fn()}));
vi.mock("./integration-settings",()=>({readIntegration:async()=>({secret:"test"})}));
vi.mock("../cms",()=>({readStoredSettings:async()=>({})}));
const msg={to:["buyer@example.org"],subject:"Devis été",html:"<p>Test</p>"};
const segment="78261eea-8f8b-4381-83c6-79fa7120f1cf";
it("one envelope per transaction",()=>{
 expect(()=>prepareMail({...msg,to:[...msg.to,"other@example.org"]})).toThrow();
 expect(()=>prepareMail({...msg,to:["a@example.org,b@example.org"]})).toThrow();
 expect(()=>prepareMail({...msg,subject:"x\r\nBcc: z@example.org"})).toThrow();
 expect(()=>prepareMail({...msg,replyTo:"x@y.org\nCc: z@example.org"})).toThrow();
});
it("distinguishes automated mail and direct replies",()=>{
 expect(prepareMail(msg).from).toBe(automatic);
 expect(prepareMail({...msg,sales:true}).data).toContain("Reply-To: "+commercial);
});
it("encodes a PDF only on individual commercial messages",()=>{
 const pdf=Buffer.from("%PDF-1.4\n%%EOF").toString("base64");
 expect(validPdf("abcd")).toBe(false);
 expect(()=>prepareMail({...msg,pdf})).toThrow();
 const mime=prepareMail({...msg,sales:true,pdf}).data;
 expect(mime).toContain("multipart/mixed");
 expect(mime).toContain(pdf);
});
it("attaches a validated XLSX bulletin to a commercial message",()=>{
 const xlsx={filename:"semel-stock-202612261200.xlsx",base64:Buffer.from("PK\u0003\u0004fixture").toString("base64")};
 expect(()=>prepareMail({...msg,xlsx:{...xlsx,filename:"../evil.xlsx"}})).toThrow();
 expect(()=>prepareMail({...msg,xlsx:{...xlsx,base64:"not-base64"}})).toThrow();
 const mime=prepareMail({...msg,sales:true,xlsx}).data;
 expect(mime).toContain("multipart/mixed");
 expect(mime).toContain("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
 expect(mime).toContain('filename="semel-stock-202612261200.xlsx"');
 expect(mime).toContain(xlsx.base64);
});
it("never falls back to a marketing provider",async()=>{
 vi.stubEnv("VDS_MAIL_ENABLED","false");
 vi.stubEnv("RESEND_API_KEY","fake");
 expect(await sendDeskReply("x@example.org","private","A")).toMatchObject({sent:false,reason:"not_configured"});
 expect(outboundFetch).not.toHaveBeenCalled();
 vi.unstubAllEnvs();
});
it("rejects customer data in broadcasts",()=>{
 expect(()=>broadcast({template:"news",...{to:"x@example.org"}},segment)).toThrow();
});
it("creates only an unsubscribable draft for an existing segment",async()=>{
 vi.stubEnv("MARKETING_SEGMENT_ID",segment);
 vi.mocked(outboundFetch).mockResolvedValueOnce(Response.json({id:"draft"}));
 await draftCampaign({template:"greetings"});
 const [url,options]=vi.mocked(outboundFetch).mock.calls[0];
 expect(url).toBe("https://api.resend.com/broadcasts");
 expect(JSON.parse(String(options?.body))).toMatchObject({send:false,segment_id:segment,html:expect.stringContaining("RESEND_UNSUBSCRIBE_URL")});
 vi.unstubAllEnvs();
});

it("keeps internal alerts on the two approved mailboxes",()=>{
  expect(officeRecipient("info@semelsavunma.com")).toBe("info@semelsavunma.com.tr");
  expect(officeRecipient("CONTACT@semelsavunma.com.tr")).toBe("contact@semelsavunma.com.tr");
  expect(officeRecipient("outsider@example.org")).toBe("");
});
