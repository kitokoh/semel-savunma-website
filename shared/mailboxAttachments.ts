export const MAILBOX_ATTACHMENT_LIMIT = 3;
export const MAILBOX_MIB = 1024 * 1024;
export const MAILBOX_ATTACHMENT_BYTES = 3 * MAILBOX_MIB;
export const MAILBOX_ATTACHMENT_TOTAL = 5 * MAILBOX_MIB;
export const MAILBOX_ATTACHMENT_JSON_LIMIT = 7_800_000;
export const MAILBOX_ATTACHMENT_BASE64 = Math.ceil(MAILBOX_ATTACHMENT_BYTES / 3) * 4;
export const MAILBOX_ATTACHMENT_DOWNLOAD_LIMIT = MAILBOX_ATTACHMENT_BASE64 + 1024;
export const MAILBOX_ATTACHMENT_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".txt"] as const;
export const MAILBOX_ATTACHMENT_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg", "text/plain"] as const;
export const MAILBOX_ATTACHMENT_ISSUES = [
  "ATTACHMENT_COUNT", "ATTACHMENT_FILE_SIZE", "ATTACHMENT_TOTAL_SIZE", "ATTACHMENT_FORMAT",
  "ATTACHMENT_GATEWAY_LIMIT", "ATTACHMENT_BRIDGE_LIMIT", "ATTACHMENT_SMTP_SIZE", "ATTACHMENT_SMTP_REJECTED",
] as const;
export type AttachmentIssue = typeof MAILBOX_ATTACHMENT_ISSUES[number];

const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;
export function attachmentSize(base64: string) {
  if (!base64 || base64.length % 4 !== 0 || base64.length > MAILBOX_ATTACHMENT_BASE64 || !base64Pattern.test(base64) || /\s/.test(base64)) return 0;
  return (base64.length / 4 * 3) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
}

export function attachmentIssueForFiles(files: readonly { name:string;size:number }[]): AttachmentIssue | undefined {
  if (files.length > MAILBOX_ATTACHMENT_LIMIT) return "ATTACHMENT_COUNT";
  let total = 0;
  for (const {name,size} of files) {
    if (size > MAILBOX_ATTACHMENT_BYTES) return "ATTACHMENT_FILE_SIZE";
    if (!Number.isSafeInteger(size) || size<1 || name.length>255 ||
        !MAILBOX_ATTACHMENT_EXTENSIONS.some(e=>name.toLowerCase().endsWith(e))) return "ATTACHMENT_FORMAT";
    total += size;
  }
  if (total > MAILBOX_ATTACHMENT_TOTAL) return "ATTACHMENT_TOTAL_SIZE";
}

export function attachmentErrorCode(message?:string): AttachmentIssue | undefined {
  if (!message) return;
  const code = (candidate:unknown) => MAILBOX_ATTACHMENT_ISSUES.find(issue=>issue===candidate);
  const direct = code(message);
  if (direct) return direct;
  // The tRPC input parser transports Zod issue arrays in an error message.
  // Only recognize fixed codes; never display raw validation/debug metadata.
  if (!message.startsWith("[")) return;
  try {
    const issues:unknown = JSON.parse(message);
    if (Array.isArray(issues)) for (const issue of issues) {
      const recognized = code(issue?.message);
      if (recognized) return recognized;
    }
  } catch { /* response was not an input-validation array */ }
}
