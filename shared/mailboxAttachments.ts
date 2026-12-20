export const MAILBOX_ATTACHMENT_LIMIT = 3;
export const MAILBOX_ATTACHMENT_BYTES = 1024 * 1024;
export const MAILBOX_ATTACHMENT_TOTAL = 2 * 1024 * 1024;
export const MAILBOX_ATTACHMENT_JSON_LIMIT = 3_500_000;
export const MAILBOX_ATTACHMENT_BASE64 = Math.ceil(MAILBOX_ATTACHMENT_BYTES / 3) * 4;
export const MAILBOX_ATTACHMENT_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".txt"] as const;
export const MAILBOX_ATTACHMENT_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg", "text/plain"] as const;
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;
export function attachmentSize(base64: string) {
  if (!base64 || base64.length % 4 !== 0 || base64.length > MAILBOX_ATTACHMENT_BASE64 || !base64Pattern.test(base64)) return 0;
  return (base64.length / 4 * 3) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
}
