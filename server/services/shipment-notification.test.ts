import { beforeEach, expect, test, vi } from "vitest";
import { sendOrderPhotoNotification } from "./email";
import { sendCustomerPhotoWhatsApp } from "./whatsapp";

const { post, submit } = vi.hoisted(() => ({ post: vi.fn(), submit: vi.fn() }));
vi.mock("../_core/fetch", () => ({ outboundFetch: post }));
vi.mock("../_core/env", () => ({ env: { config: () => "https://site.example.invalid" } }));
vi.mock("../cms", () => ({}));
vi.mock("./vds-mail", () => ({ localReady: () => true, submitLocal: submit, automatic: vi.fn() }));
vi.mock("./integration-settings", () => ({ readIntegration: async () => ({
  secret: "test-only", settings: { phoneNumberId: "12345", graphApiVersion:"v27.0" },
}) }));

const input = { to: "+12025550100", jpeg: Buffer.from([255,216,255,217]), reference: "QA-1", locale:"tr" };
beforeEach(() => { post.mockReset(); submit.mockReset(); });

test("WhatsApp uses the uploaded media ID without a private URL or a session", async () => {
  post.mockResolvedValueOnce(Response.json({id:"1234567"}))
    .mockResolvedValueOnce(Response.json({messages:[{id:"queued"}]}));
  expect(await sendCustomerPhotoWhatsApp(input)).toEqual({sent:true,id:"queued"});
  expect(post).toHaveBeenCalledTimes(2);
  const [[upload, opts], [dest, message]] = post.mock.calls;
  expect(upload).toBe("https://graph.facebook.com/v27.0/12345/media");
  expect(opts.body.get("messaging_product")).toBe("whatsapp");
  expect(opts.body.get("file").type).toBe("image/jpeg");
  expect(Buffer.from(await opts.body.get("file").arrayBuffer())).toEqual(input.jpeg);
  expect(dest).toBe("https://graph.facebook.com/v27.0/12345/messages");
  expect(JSON.parse(message.body).template.components[0].parameters[0].image).toEqual({ id:"1234567" });
  expect(message.body).not.toContain("https://");
});

test("a missing media ID or receipt is reported as unconfirmed", async () => {
  post.mockResolvedValueOnce(Response.json({}));
  expect((await sendCustomerPhotoWhatsApp(input)).sent).toBe(false);
  expect(post).toHaveBeenCalledTimes(1);
  post.mockResolvedValueOnce(Response.json({id:"123"})).mockResolvedValueOnce(Response.json({}));
  expect((await sendCustomerPhotoWhatsApp(input)).sent).toBe(false);
});

test("no upload for an invalid recipient or image larger than the WhatsApp limit", async () => {
  expect((await sendCustomerPhotoWhatsApp({...input,to:"invalid"})).sent).toBe(false);
  expect((await sendCustomerPhotoWhatsApp({...input,jpeg:Buffer.alloc(5_000_001)})).sent).toBe(false);
  expect(post).not.toHaveBeenCalled();
});

test.each(["tr","fr","en","ar","uk","ru"])("email links to the authenticated %s order without an image beacon",async locale=>{
  submit.mockResolvedValue("queued");
  await sendOrderPhotoNotification({to:"example@example.invalid",orderId:"order-id",reference:"QA-1",locale,customerName:"<private>"});
  const { html } = submit.mock.calls[0][0];
  expect(html).toContain("https://site.example.invalid/"+locale+"/hesabim/siparisler/order-id");
  expect(html).toContain("&lt;private&gt;");
  expect(html).not.toContain("<img");
  expect(html).toContain(locale==="ar" ? 'dir="rtl"' : 'dir="ltr"');
});
