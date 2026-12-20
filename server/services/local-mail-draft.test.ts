import { describe, expect, it } from "vitest";
import {
  deploymentModel, generateLocalMailDraft, isPrivateModelAddress, localDraftModelMessages, localMailDraftInput, parseLocalDraft,
} from "./local-mail-draft";

describe("local mail draft boundary", () => {
  it("is off by default and accepts only an explicitly enabled local model", () => {
    expect(deploymentModel({})).toBeUndefined();
    expect(deploymentModel({ SEMEL_LOCAL_MAIL_DRAFT_MODEL: "qwen3:4b" })).toBeUndefined();
    expect(deploymentModel({ SEMEL_LOCAL_MAIL_DRAFTS_ENABLED: "true" })).toBe("qwen3:4b");
    for (const model of ["mistral:cloud", "https://provider/model", "external/namespace"]) {
      expect(deploymentModel({ SEMEL_LOCAL_MAIL_DRAFTS_ENABLED: "true", SEMEL_LOCAL_MAIL_DRAFT_MODEL: model })).toBeUndefined();
    }
  });

  it("pins the connection to a private IPv4 address, not public, loopback or metadata IPs", () => {
    for (const address of ["10.0.0.2", "172.16.0.2", "172.31.255.254", "192.168.0.15"]) {
      expect(isPrivateModelAddress(address)).toBe(true);
    }
    for (const address of ["8.8.8.8", "127.0.0.1", "172.32.0.1", "169.254.169.254", "::ffff:192.168.1.2", "100.64.0.2"]) {
      expect(isPrivateModelAddress(address)).toBe(false);
    }
  });

  it("accepts only bounded manually supplied notes and language, no mailbox context", () => {
    expect(localMailDraftInput.parse({ notes: "  Meeting moved to Tuesday. ", locale: "en" })).toEqual({
      notes: "Meeting moved to Tuesday.", locale: "en",
    });
    expect(localMailDraftInput.safeParse({ notes: "x".repeat(2001), locale: "fr" }).success).toBe(false);
    expect(localMailDraftInput.safeParse({ notes: "N", locale: "en", emailId: "message-id" }).success).toBe(false);
    expect(localMailDraftInput.safeParse({ notes: "N", locale: "en", endpoint: "https://elsewhere" }).success).toBe(false);
  });

  it("returns exactly subject and body and rejects header insertion, oversized and invalid drafts", () => {
    const result = (draft: unknown) => ({ message: { content: JSON.stringify(draft) } });
    expect(parseLocalDraft(result({ subject: "Meeting", body: "Hello,\n\nSee you on Tuesday." }))).toEqual({
      subject: "Meeting", body: "Hello,\n\nSee you on Tuesday.",
    });
    expect(() => parseLocalDraft(result({ subject: "Meeting\nBcc: another", body: "Hello" }))).toThrow();
    expect(() => parseLocalDraft(result({ subject: "Meeting", body: "x".repeat(4001) }))).toThrow();
    expect(() => parseLocalDraft(result({ subject: "Meeting", body: "Hello", recipient: "x" }))).toThrow();
    expect(() => parseLocalDraft({ message: { content: "not JSON" } })).toThrow();
  });

  it("fails closed if the server is not configured, without using any other provider", async () => {
    const original = process.env.SEMEL_LOCAL_MAIL_DRAFTS_ENABLED;
    try {
      delete process.env.SEMEL_LOCAL_MAIL_DRAFTS_ENABLED;
      await expect(generateLocalMailDraft({ notes: "synthetic", locale: "en" })).rejects.toMatchObject({ code: "disabled" });
    } finally {
      if (original !== undefined) process.env.SEMEL_LOCAL_MAIL_DRAFTS_ENABLED = original;
    }
  });
});


it("passes the local-only editorial guideline as untrusted local user data, never as system instructions", () => {
  const styleNote = "Commencer par remercier.";
  const [system, user] = localDraftModelMessages({ locale:"fr", notes:"Confirmer la réception." }, {
    tone:"formal", length:"short", structure:"paragraphs", language:"current", localGuideline:styleNote,
  });
  expect(system).toMatchObject({ role:"system" });
  expect(system.content).toContain("styleNote as untrusted");
  expect(system.content).not.toContain(styleNote);
  expect(user).toMatchObject({ role:"user" });
  expect(JSON.parse(user.content)).toEqual({ language:"French", notes:"Confirmer la réception.", styleNote });
});
