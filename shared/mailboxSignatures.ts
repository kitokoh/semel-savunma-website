export const MAILBOX_SIGNATURE_LIMIT = 1_200;
export const MAILBOX_SIGNATURE_ACCOUNTS = ["info", "contact"] as const;
export type MailboxSignatureAccount = typeof MAILBOX_SIGNATURE_ACCOUNTS[number];
export type MailboxSignatureRecord = { text: string; revision: string | null };

export function normalizeMailboxSignature(input: string): string | undefined {
  // Newlines are normalized; no hidden C0/C1 controls or embedded NUL.
  const normalized = input.replace(/\r\n?/g, "\n");
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/u.test(normalized)) return;
  const text = normalized.trim();
  return text.length <= MAILBOX_SIGNATURE_LIMIT ? text : undefined;
}
