import { expect, test, type Page } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

// All reads and writes are intercepted. No real offer, recipient, or mail.
async function scenario(page: Page, superAdmin: boolean, ordered = false) {
  const origin = new URL(test.info().project.use.baseURL!).origin;
  const line = { id: "line-a", productCode: "QA-A", productName: "Fixture", quantity: 4, fulfillmentPath: "stock" };
  const order = { id: "order-a", reference: "QA-ORDER", status: "confirmed", lines: [], shipments: [], proformas: [] as {number:string;id:string}[] };
  const dossier = {
    id: "10000000-0000-4000-8000-000000000001", reference: "QA-DOS", customerName: "Fixture",
    customerEmail: "fixture@example.invalid", currency: "EUR", locale: "en", status: ordered ? "ordered" : "open",
    lines: [line], offers: [] as Record<string,unknown>[], order: ordered ? order : null,
  };
  const writes: { method:string; input:Record<string,unknown> }[] = [];
  await page.context().addCookies([{name:CONSENT_COOKIE, url:origin, value:encodeURIComponent(JSON.stringify({
    version:CONSENT_VERSION, analytics:false, marketing:false, savedAt:Date.now(),
  }))}]);
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith("/api/")) return route.fulfill({json:{}});
    if (!url.pathname.startsWith("/trpc/")) return req.method() === "GET" ? route.continue() : route.abort();
    const batch = url.searchParams.has("batch");
    const payload = req.method() === "POST" ? req.postDataJSON() : null;
    const result = decodeURIComponent(url.pathname.slice(6)).split(",").map((method, i) => {
      const input = (batch ? payload?.[i] : payload)?.json;
      const ok = (json: unknown) => ({ result: { data: { json } } });
      if (req.method() === "POST" && method.startsWith("commercialFlow.")) writes.push({ method, input });
      switch (method) {
        case "auth.me": return ok({ id: "admin-qa", role: "admin", email: "admin@example.invalid", name: "QA" });
        case "admin.privileges": return ok({superAdmin});
        case "cms.publicSettings": return ok({});
        case "commercialFlow.signingDefaults": return ok({defaults:{signature:false,stamp:false,request:false}});
        case "commercialFlow.list": return ok([dossier]);
        case "commercialFlow.get": return ok(dossier);
        case "commercialFlow.previewOffer": return ok({subtotal:"50.00",total:"50.00",lines:[{...line,lineTotal:"50.00"}]});
        case "commercialFlow.saveOfferDraft":
          dossier.offers = [{ ...input, number:"QA-R1",id:"offer-1",status:"draft",currency:"EUR",revision:1,validatedAt:null }];
          return ok({ok:true});
        case "commercialFlow.validateOffer":
          dossier.offers[0].validatedAt = "2027-01-01";
          return ok({ok:true});
        case "commercialFlow.publishOffer":
          dossier.offers[0].status = "published";
          return ok({ok:true,sent:true});
        case "commercialFlow.issueProforma":
          order.proformas.push({id:"pf-1",number:"QA-PF-1"});
          return ok({ok:true,sent:false});
        case "commercialFlow.retryDocument": return ok({sent:true});
        default: return ok([]);
      }
    });
    return route.fulfill({json:batch ? result : result[0]});
  });
  await page.goto("/en/admin/parcours-commercial", {waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:/^open$/i}).click();
  return writes;
}

for (const superAdmin of [true, false]) {
  test((superAdmin ? "Super admin" : "Admin") + " can save after preview, validate and publish a quote", async ({page}) => {
    const writes = await scenario(page,superAdmin);
    const save = page.getByRole("button",{name:/^save draft$/i});
    const validate = page.getByRole("button",{name:/^validate offer$/i});
    const publish = page.getByRole("button",{name:/^publish and send$/i});
    await page.getByRole("button",{name:/^prepare quote$/i}).click();
    const price = page.getByPlaceholder("Unit price");
    await price.fill("12,50");
    await page.getByRole("button",{name:/^preview$/i}).click();
    await expect(page.getByText("Preview · Total 50.00 EUR", { exact: true })).toBeVisible();
    await expect(page.getByRole("listitem").filter({has: page.getByText("QA-A", {exact: true})})
      .getByText("50.00", {exact: true})).toBeVisible();
    await expect(save).toBeEnabled();
    await save.click();
    await expect(validate).toBeEnabled();
    await expect(publish).toHaveCount(0);
    expect(writes[0].input.lines).toMatchObject([{unitPrice:"12.50"}]);
    await price.fill("10.99");
    await expect(validate).toBeDisabled();
    await save.click();
    await expect(validate).toBeEnabled();
    await validate.click();
    await publish.click();
    await expect(publish).toHaveCount(0);
    expect(writes.map(w=>w.method)).toEqual(["commercialFlow.saveOfferDraft","commercialFlow.saveOfferDraft","commercialFlow.validateOffer","commercialFlow.publishOffer"]);
    await expect(page.getByRole("button",{name:/create and send proforma/i})).toHaveCount(0);
  });
}

test("An issued proforma remains available if the delivery fails",async ({page})=>{
  const writes = await scenario(page,true,true);
  const issue = page.getByRole("button",{name:/create and send proforma/i});
  await issue.click();
  const message = page.getByText(/Email delivery failed/i);
  await expect(message).toBeVisible();
  await expect(page.getByRole("button",{name:/download pdf/i})).toBeEnabled();
  await expect(issue).toHaveCount(0);
  await page.getByText("QA-PF-1").locator("..").getByRole("button").last().click();
  await expect(message).toHaveCount(0);
  expect(writes.map(w=>w.method)).toEqual(["commercialFlow.issueProforma","commercialFlow.retryDocument"]);
  expect(writes[0].input.orderId).toBe("order-a");
  expect(writes[1].input).toMatchObject({kind:"proforma",id:"pf-1"});
});
