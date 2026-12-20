import { z } from "zod";

// Obvious identifiers only; this is not a claim of de-identification.
export function hasCloudNoteIdentifier(text: string) {
  const value = text.normalize("NFKC").replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/gu, "");
  return /[@＠]|\b(?:[a-z][a-z\d+.-]*:\/\/|www\.|mailto:)/iu.test(value)
    || /\b[a-z\d-]+\.(?:com|org|net|edu|gov|info|biz|io|co|fr|tr|uk|de|ru|ua)(?:\b|\/)/iu.test(value)
    || /(?:\p{Nd}[\s().+\-\u2010-\u2015]*){7}/u.test(value)
    || /(?:^|\n)\s*(?:from|to|sent|de|à|envoyé|kimden|kime|subject|objet|bcc|cc)\s*:/iu.test(value);
}

// Style selections use fixed vocabulary. The optional guideline is inert until
// the local service includes it as untrusted user-role context.
export const mailDraftPreferencesInput = z.strictObject({
  tone: z.enum(["professional", "formal", "warm"]),
  length: z.enum(["short", "standard"]),
  structure: z.enum(["paragraphs", "bullets"]),
  language: z.enum(["current", "fr", "en", "tr", "ar", "ru", "uk"]),
  localGuideline: z.string().trim().max(280).refine(value => !hasCloudNoteIdentifier(value), "Use non-confidential instructions without contact details.").default(""),
});

export type MailDraftPreferences = z.infer<typeof mailDraftPreferencesInput>;

export const defaultMailDraftPreferences: MailDraftPreferences = {
  tone: "professional", length: "short", structure: "paragraphs", language: "current", localGuideline: "",
};

const tone = {
  professional: "Use a neutral professional tone.",
  formal: "Use a formal, respectful tone.",
  warm: "Use a warm but professional tone.",
};
const length = {
  short: "Prefer one or two short paragraphs.",
  standard: "Prefer two or three short paragraphs.",
};
const structure = {
  paragraphs: "Use simple prose and no list.",
  bullets: "Use a short plain-text list only if the notes contain multiple explicit points.",
};
export function mailDraftStyleInstruction(preferences: MailDraftPreferences) {
  return [tone[preferences.tone], length[preferences.length], structure[preferences.structure]].join(" ");
}

export function mailDraftLanguage<T extends Exclude<MailDraftPreferences["language"], "current">>(
  preferences: MailDraftPreferences, current: T,
) {
  return preferences.language === "current" ? current : preferences.language;
}
