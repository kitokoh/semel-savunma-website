import { describe, expect, it, vi } from "vitest";
import { generateCloudMailDraft } from "./cloud-mail-draft";

const fakeKey = "fake_credential_only_for_mocked_provider";
const fakeToken = "fake.cloud.test_only_bearer";
const projectId = "1b6beed4-5200-4b70-9c1c-e9158abf69c0";
const accountId = "0".repeat(32);
const instanceCrn = "crn:v1:bluemix:public:pm-20:eu-de:a/" + accountId + ":5df183e4-7c0c-490b-999e-543227be0df1::";
const notes = "Remercier pour le partage du calendrier.";
const ibm = { provider: "ibm", locale: "fr", notes, externalConsent: true } as const;
const cf = { ...ibm, provider: "cloudflare" } as const;
const preview = { subject: "Merci", body: "Merci d’avoir partagé le calendrier." };
const draft = () => Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(preview) } }] });
const bearer = () => Response.json({ token_type: "Bearer", access_token: fakeToken });
const resource = (plan = "lite", status = "active", crn = instanceCrn) => ({ entity: { crn, status, plan: { name: plan } } });
let time = 86_400_000 * 7;
const clock = () => time += 9_000;
const both = { projectId, instanceCrn };

describe("Cloudflare and IBM routes: entirely simulated network", () => {
  it("does not enable new providers from an environment credential or invalid routing", async () => {
    const mock = vi.fn<typeof fetch>();
    await expect(generateCloudMailDraft(cf, { SEMEL_MAIL_DRAFT_CLOUDFLARE_KEY: fakeKey }, mock, clock, undefined, undefined, { accountId })).rejects.toMatchObject({ code: "disabled" });
    await expect(generateCloudMailDraft(cf, {}, mock, clock, fakeKey, undefined, { accountId: accountId + "/?x=1" })).rejects.toMatchObject({ code: "disabled" });
    await expect(generateCloudMailDraft(ibm, {}, mock, clock, fakeKey, undefined, { projectId, instanceCrn: instanceCrn.replace("eu-de", "us-south") })).rejects.toMatchObject({ code: "disabled" });
    for (const raw of [{ externalConsent: false }, { originalMail: "message" }, { notes: "example@example.test" }]) {
      await expect(generateCloudMailDraft({ ...cf, ...raw } as typeof cf, {}, mock, clock, fakeKey, undefined, { accountId })).rejects.toThrow();
    }
    expect(mock).not.toHaveBeenCalled();
  });

  it("sends only typed notes to the pinned direct Cloudflare route without logging or tools", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => draft());
    await expect(generateCloudMailDraft(cf, {}, fetcher, clock, fakeKey, undefined, { accountId })).resolves.toEqual(preview);
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, request] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/" + accountId + "/ai/v1/chat/completions");
    expect(request).toMatchObject({ method: "POST", cache: "no-store", redirect: "error" });
    const json = JSON.parse(String(request?.body));
    expect(json).toMatchObject({ model: "@cf/openai/gpt-oss-20b", max_tokens: 700, stream: false });
    expect(json.messages).toHaveLength(2);
    expect(JSON.parse(json.messages[1].content)).toEqual({ language: "French", notes });
    expect(json).not.toHaveProperty("tools");
    expect(json).not.toHaveProperty("response_format");
    expect(JSON.stringify(json)).not.toContain(fakeKey);
  });

  it("authenticates and independently checks the exact active Lite instance before every inference", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockImplementationOnce(async () => bearer())
      .mockImplementationOnce(async () => Response.json({ resources: [resource()] }))
      .mockImplementationOnce(async () => draft())
      .mockImplementationOnce(async () => bearer())
      .mockImplementationOnce(async () => Response.json({ resources: [resource("v2-standard")] }));
    await expect(generateCloudMailDraft(ibm, {}, fetcher, clock, fakeKey, {
      tone: "formal", length: "standard", structure: "bullets", language: "tr",
      localGuideline: "Private style guidance stays local.",
    }, both)).resolves.toEqual(preview);
    await expect(generateCloudMailDraft(ibm, {}, fetcher, clock, fakeKey, undefined, both)).rejects.toMatchObject({ code: "free_plan_unverified" });
    expect(fetcher).toHaveBeenCalledTimes(5);
    const [iam, probe, inference] = fetcher.mock.calls;
    expect(iam[0]).toBe("https://iam.cloud.ibm.com/identity/token");
    const form = new URLSearchParams(String(iam[1]?.body));
    expect([...form.keys()]).toEqual(["grant_type", "apikey"]);
    expect(form.get("apikey")).toBe(fakeKey);
    expect(String(probe[0])).toMatch(/^https:\/\/eu-de\.ml\.cloud\.ibm\.com\/ml\/v4\/instances\?/);
    expect(new URL(String(probe[0])).searchParams.get("project_id")).toBe(projectId);
    expect(new URL(String(probe[0])).searchParams.get("version")).toBe("2020-09-01");
    expect(probe[1]).toMatchObject({ method: "GET", redirect: "error", cache: "no-store" });
    expect(probe[1]?.body).toBeUndefined();
    expect(probe[1]?.signal).toBe(iam[1]?.signal);
    expect(inference[1]?.signal).toBe(iam[1]?.signal);
    expect(inference[0]).toBe("https://eu-de.ml.cloud.ibm.com/ml/v1/text/chat?version=2024-03-14");
    const body = JSON.parse(String(inference[1]?.body));
    expect(body).toMatchObject({ model_id: "ibm/granite-4-h-small", project_id: projectId, max_tokens: 700 });
    expect(JSON.parse(body.messages[1].content)).toEqual({ language: "Turkish", notes });
    expect(body.messages[0].content).toContain("formal, respectful tone");
    expect(JSON.stringify(body)).not.toContain("Private style guidance stays local.");
    for (const part of [String(iam[1]?.body), String(probe[0])]) expect(part).not.toContain(notes);
    expect(JSON.stringify(body)).not.toContain(instanceCrn);
    expect(JSON.stringify(body)).not.toContain(fakeKey);
  });

  it.each([
    ["missing", { resources: [] }],
    ["pagination", { next: { href: "https://not-used.invalid" }, resources: [resource()] }],
    ["unverified extra instance", { resources: [resource(), resource("v2-standard")] }],
    ["count mismatch", { total_count: 2, resources: [resource()] }],
    ["inactive instance", { resources: [resource("lite", "inactive")] }],
    ["different Frankfurt CRN", { resources: [resource("lite", "active", instanceCrn.replace("5df183e4", "5df183e5"))] }],
    ["nonliteral plan", { resources: [resource("LITE")] }],
  ] as const)("blocks IBM inference: %s", async (_case, json) => {
    const fetcher = vi.fn<typeof fetch>()
      .mockImplementationOnce(async () => bearer())
      .mockImplementationOnce(async () => Response.json(json));
    await expect(generateCloudMailDraft(ibm, {}, fetcher, clock, fakeKey, undefined, both)).rejects.toMatchObject({ code: "free_plan_unverified" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it.each([401, 429, 503])("blocks IBM inference and hides upstream auth errors (%s)", async status => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ error: fakeKey }, { status }));
    await expect(generateCloudMailDraft(ibm, {}, fetcher, clock, fakeKey, undefined, both)).rejects.toMatchObject({ code: "free_plan_unverified", message: "free_plan_unverified" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("limits free quota use locally; never retries or switches providers on HTTP 429", async () => {
    time += 86_400_000;
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(null, { status: 429 }));
    for (let i = 0; i < 30; i++) {
      await expect(generateCloudMailDraft(cf, {}, fetcher, clock, fakeKey, undefined, { accountId })).rejects.toMatchObject({ code: "rate_limited" });
    }
    await expect(generateCloudMailDraft(cf, {}, fetcher, clock, fakeKey, undefined, { accountId })).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetcher).toHaveBeenCalledTimes(30);
  });
});
