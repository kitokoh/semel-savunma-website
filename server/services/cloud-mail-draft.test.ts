import { describe, expect, it, vi } from "vitest";
import { cloudMailDraftInput, cloudMailDraftStatus, generateCloudMailDraft, hasCloudNoteIdentifier } from "./cloud-mail-draft";

const enabled = {
  SEMEL_MAIL_DRAFT_OPENROUTER_FREE_ZDR: "true",
  SEMEL_MAIL_DRAFT_OPENROUTER_KEY: "sk-or-fake_key_DO_NOT_USE",
  SEMEL_MAIL_DRAFT_GROQ_FREE_ZDR: "true",
  SEMEL_MAIL_DRAFT_GROQ_KEY: "gsk_fake_key_DO_NOT_USE",
};
const input = {
  provider: "openrouter", locale: "fr", notes: "Confirmer la réception.", externalConsent: true,
} as const;
const sample = { subject: "Confirmation", body: "Bonjour, nous avons bien reçu votre message." };

function response(content = JSON.stringify(sample)) {
  return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
}

describe("optional external draft providers (synthetic inputs, mocked transport)", () => {
  it("is disabled by default and requires the provider-specific key and free/ZDR attestation", async () => {
    expect(cloudMailDraftStatus({})).toEqual({ openrouter: false, groq: false, cloudflare: false, ibm: false });
    expect(cloudMailDraftStatus({ SEMEL_MAIL_DRAFT_OPENROUTER_KEY: enabled.SEMEL_MAIL_DRAFT_OPENROUTER_KEY })).toEqual({ openrouter: false, groq: false, cloudflare: false, ibm: false });
    expect(cloudMailDraftStatus({ ...enabled, SEMEL_MAIL_DRAFT_GROQ_KEY: enabled.SEMEL_MAIL_DRAFT_OPENROUTER_KEY })).toEqual({ openrouter: true, groq: false, cloudflare: false, ibm: false });
    expect(cloudMailDraftStatus(enabled)).toEqual({ openrouter: true, groq: true, cloudflare: false, ibm: false });
    const fetcher = vi.fn<typeof fetch>();
    await expect(generateCloudMailDraft(input, {}, fetcher)).rejects.toMatchObject({ code: "disabled" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("requires per-request affirmative consent and rejects ambient fields, URLs, addresses and phone numbers", async () => {
    for (const notes of ["écrire à x＠example.net", "032 456 78 90", "tel +١ (٢٣٤) ٥٦٧٨٩٠١", "https://example.test/abc",
      "exemple.com pour agenda", "De: quelqu’un\nDemain", "www.exemple.test"]) {
      expect(hasCloudNoteIdentifier(notes)).toBe(true);
      expect(cloudMailDraftInput.safeParse({ ...input, notes }).success).toBe(false);
    }
    expect(cloudMailDraftInput.safeParse(input).success).toBe(true);
    for (const invalid of [{ externalConsent: false }, { provider: "custom" }, { notes: "a".repeat(2001) }, { original: "body" }, { id: "this-mail" },
      { endpoint: "https://example.test" }, { contact: "person" }, { attachment: "file" }, { signature: "person" }]) {
      expect(cloudMailDraftInput.safeParse({ ...input, ...invalid }).success).toBe(false);
    }
    const fetcher = vi.fn<typeof fetch>();
    await expect(generateCloudMailDraft({ ...input, notes: "abc@example.test" }, enabled, fetcher)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends only approved written notes to the fixed free OpenRouter route without redirect or provider fallback", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    await expect(generateCloudMailDraft(input, enabled, fetcher, () => 20_000)).resolves.toEqual(sample);
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(options?.redirect).toBe("error");
    expect(options?.cache).toBe("no-store");
    const request = JSON.parse(String(options?.body));
    expect(request).toHaveProperty("model", "openrouter/free");
    expect(request.provider).toEqual({
      allow_fallbacks: false, require_parameters: true, data_collection: "deny", zdr: true,
      max_price: { prompt: 0, completion: 0 },
    });
    expect(request.messages).toHaveLength(2);
    expect(JSON.parse(request.messages[1].content)).toEqual({ language: "French", notes: input.notes });
    expect(request).not.toHaveProperty("tools");
    expect(request).not.toHaveProperty("user");
  });

  it("uses the language chosen for this draft without changing defaults", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    await generateCloudMailDraft({...input, locale:"tr", draftLanguage:"fr"}, enabled, fetcher, () => 40_000, undefined, {
      tone:"formal", length:"short", structure:"paragraphs", language:"tr", localGuideline:"",
    });
    const request = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(JSON.parse(request.messages[1].content)).toEqual({language:"French",notes:input.notes});
  });

  it("applies fixed style vocabulary and preferred language without changing the outbound note", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response());
    await generateCloudMailDraft(input, enabled, fetcher, () => 50_000, undefined, {
      tone: "formal", length: "standard", structure: "bullets", language: "tr",
      localGuideline: "Never send this private style note onward.",
    });
    const request = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(request.messages[0].content).toContain("formal, respectful tone");
    expect(request.messages[0].content).toContain("two or three short paragraphs");
    expect(request.messages[0].content).toContain("Never assist");
    expect(JSON.stringify(request)).not.toContain("Never send this private style note onward.");
    expect(JSON.parse(request.messages[1].content)).toEqual({ language: "Turkish", notes: input.notes });
  });

  it("uses a fixed Groq model and does not retry or switch providers on quota failure", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(null, { status: 429 }));
    const work = { ...input, provider: "groq" } as const;
    await expect(generateCloudMailDraft(work, enabled, fetcher, () => 40_000)).rejects.toMatchObject({ code: "rate_limited" });
    await expect(generateCloudMailDraft(work, enabled, fetcher, () => 40_500)).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(JSON.parse(String(options?.body))).toHaveProperty("model", "openai/gpt-oss-20b");
  });

  it("fails closed for malformed, oversized or header-injected model output", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockImplementationOnce(async () => response("not-json"))
      .mockImplementationOnce(async () => new Response("x".repeat(64_001)))
      .mockImplementationOnce(async () => response(JSON.stringify({ ...sample, subject: "Confirmation\nBcc: other" })));
    for (const t of [60_000, 80_000, 100_000]) {
      await expect(generateCloudMailDraft(input, enabled, fetcher, () => t)).rejects.toMatchObject({ code: "unavailable" });
    }
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
