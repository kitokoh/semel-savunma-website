import { defaultMailDraftPreferences, mailDraftPreferencesInput, type MailDraftPreferences } from "../../shared/mail-draft-preferences";
import { readIntegration, saveIntegration } from "./integration-settings";

const id = "maildraft.editorial" as const;

export async function readMailDraftPreferences(): Promise<MailDraftPreferences> {
  const row = await readIntegration(id, { tolerateInvalidSecret: true });
  const data = mailDraftPreferencesInput.safeParse(row.settings);
  return data.success ? data.data : { ...defaultMailDraftPreferences };
}

export async function saveMailDraftPreferences(input: MailDraftPreferences, updatedBy: string) {
  const settings = mailDraftPreferencesInput.parse(input);
  await saveIntegration({ provider: id, settings, clearSecret: true, updatedBy });
  return settings;
}
