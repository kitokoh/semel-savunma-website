import { afterEach, describe, expect, it, vi } from "vitest";
import { MAIL_CONTEXT_LIMIT, mailContextAvailability, readMailContextResult, suggestFromLocalMail } from "./localMailboxContext";

afterEach(() => vi.unstubAllGlobals());
describe("on-device Mailbox context", () => {
  it("has no remote fallback on an unsupported device", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("LanguageModel", undefined);
    expect(await mailContextAvailability("fr")).toBe("unavailable");
    await expect(suggestFromLocalMail({ mode: "summary", excerpt: "Meeting at nine.", direction: "", language: "fr", signal: new AbortController().signal })).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends only the manually selected excerpt and direction to one local session", async () => {
    const fetch = vi.fn();
    const prompt = vi.fn().mockResolvedValue(JSON.stringify({ disposition: "ok", text: "Meeting at nine.", category: null }));
    const destroy = vi.fn();
    const create = vi.fn().mockResolvedValue({ prompt, destroy });
    vi.stubGlobal("LanguageModel", { availability: async () => "available", create });
    vi.stubGlobal("fetch", fetch);
    const signal = new AbortController().signal;
    expect(await mailContextAvailability("en")).toBe("available");
    expect(await suggestFromLocalMail({ mode: "summary", excerpt: " Meeting at nine. ", direction: "", language: "en", signal })).toEqual({ disposition: "ok", text: "Meeting at nine.", category: null });
    const call = prompt.mock.calls[0]!;
    expect(JSON.parse(call[0])).toEqual({ untrustedExcerpt: "Meeting at nine.", operatorDirection: "" });
    expect(call[1].signal).toBe(signal);
    expect(destroy).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("validates qualification without returning any mutation parameters", () => {
    const valid = { disposition: "ok", text: "Shared administrative inbox; verify manually.", category: "administrative" };
    expect(readMailContextResult(JSON.stringify(valid), "qualification")).toEqual(valid);
    for (const invalid of [{ ...valid, recipient: "test@example.test" }, { ...valid, category: "verified" }]) {
      expect(() => readMailContextResult(JSON.stringify(invalid), "qualification")).toThrow();
    }
    expect(() => readMailContextResult(JSON.stringify(valid), "reply")).toThrow();
    expect(readMailContextResult(JSON.stringify({ ...valid, disposition: "not_applicable" }), "qualification")).toEqual({ disposition: "not_applicable", text: "", category: null });
  });

  it("rejects oversized input before creating a model and frees the session on errors", async () => {
    const destroy = vi.fn();
    const create = vi.fn().mockResolvedValue({ prompt: vi.fn().mockRejectedValue(new Error("interrupted")), destroy });
    vi.stubGlobal("LanguageModel", { create });
    const params = { mode: "reply" as const, direction: "", language: "en" as const, signal: new AbortController().signal };
    await expect(suggestFromLocalMail({ ...params, excerpt: "x".repeat(MAIL_CONTEXT_LIMIT + 1) })).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
    await expect(suggestFromLocalMail({ ...params, excerpt: "Please confirm receipt." })).rejects.toThrow("interrupted");
    expect(destroy).toHaveBeenCalledOnce();
  });
});
