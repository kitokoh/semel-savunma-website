import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const socket = "/run/semel-mail/smtp.sock";
export const automatic = "no-reply@semelsavunma.com.tr";
export const commercial = "contact@semelsavunma.com.tr";

// Test mail goes only to a capture service on the same computer. Never fall
// back to the test service if a VDS transport is configured but unavailable.
function smtpTarget(): string[] | null {
  if (process.env.VDS_MAIL_ENABLED === "true") {
    try {
      return statSync(socket).isSocket() ? ["--unix-socket", socket, "--url", "smtp://localhost"] : null;
    } catch { return null; }
  }
  const env = process.env;
  if ((env.NODE_ENV !== "development" && env.NODE_ENV !== "test") ||
      env.LOCAL_SMTP_ENABLED !== "true" || env.SMTP_HOST !== "127.0.0.1" ||
      env.SMTP_USER || env.SMTP_PASS || env.SMTP_SECURE === "true" || env.SMTP_STARTTLS === "true") return null;
  const port = env.SMTP_PORT ?? "";
  if (!/^\d{4,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) return null;
  return ["--url", "smtp://127.0.0.1:" + port];
}

export function localReady() {
  return smtpTarget() !== null;
}

type Message = {
  /** JPEG already decoded and re-encoded by the campaign service. */
  greetingJpeg?: string;
  to: string[]; subject: string; html: string; replyTo?: string; sales?: boolean; pdf?: string; pdfFilename?: string;
  xlsx?: { filename: string; base64: string };
  quoteThread?: { id: string; stage: "receipt" | "reply" };
};
export function prepareMail(m: Message) {
  const address = z.email().max(254);
  const [to] = z.array(address).length(1).parse(m.to);
  const from = m.sales ? commercial : automatic;
  const reply = m.sales ? commercial : address.optional().parse(m.replyTo);
  if (/[\r\n\0]/.test(m.subject)) throw new Error("Objet incorrect");
  // Only server-issued UUIDs are permitted in threading headers.
  const thread = m.quoteThread && z.object({ id:z.uuid(), stage:z.enum(["receipt","reply"]) }).parse(m.quoteThread);
  const id = (thread ? "quote-" + thread.id + "-" + thread.stage : randomUUID()) + "@semelsavunma.com.tr";
  const parent = thread?.stage === "reply" ? "<quote-" + thread.id + "-receipt@semelsavunma.com.tr>" : null;
  const parts = m.subject.match(/.{1,10}/gsu) ?? [];
  const subject = parts.map(p => "=?UTF-8?B?" + Buffer.from(p).toString("base64") + "?=").join("\r\n ");
  const boundary = "semel-" + randomUUID();
  if (m.pdf && (!m.sales || !validPdf(m.pdf))) throw new Error("PDF incorrect");
  if (m.xlsx && !validXlsx(m.xlsx)) throw new Error("XLSX incorrect");
  const pdfFilename = m.pdfFilename ?? "proforma.pdf";
  if (!/^[a-zA-Z0-9_-]{1,120}\.pdf$/.test(pdfFilename)) throw new Error("Nom PDF incorrect");
  const photo = m.greetingJpeg;
  if (photo && (m.pdf || m.xlsx || photo.length > 380000 || !/^\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(photo))) {
    throw new Error("Invalid greeting image");
  }
  const mixed = Boolean(m.pdf || m.xlsx || photo);
  const data = [
    "From: Semel Savunma <" + from + ">", "To: " + to,
    ...(reply ? ["Reply-To: " + reply] : []),
    "Date: " + new Date().toUTCString(), "Message-ID: <" + id + ">",
    ...(parent ? ["In-Reply-To: " + parent, "References: " + parent] : []),
    "Subject: " + subject, "MIME-Version: 1.0",
    ...(mixed ? ['Content-Type: multipart/'+(photo ? "related" : "mixed")+'; boundary="'+boundary+'"', "", "--"+boundary] : []),
    "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "",
    ...(Buffer.from(m.html).toString("base64").match(/.{1,76}/g) ?? []), "",
    ...(photo ? ["--"+boundary, "Content-Type: image/jpeg", "Content-ID: <greetings@semel>",
      'Content-Disposition: inline; filename="semel.jpg"', "Content-Transfer-Encoding: base64", "",
      ...(photo.match(/.{1,76}/g) ?? []), "--"+boundary+"--", ""] : []),
    ...(m.pdf ? ["--"+boundary,"Content-Type: application/pdf",
      'Content-Disposition: attachment; filename="'+pdfFilename+'"', "Content-Transfer-Encoding: base64","",
      ...(m.pdf.match(/.{1,76}/g) ?? []), "--"+boundary+"--",""] : []),
    ...(m.xlsx ? ["--"+boundary,"Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      'Content-Disposition: attachment; filename="'+m.xlsx.filename+'"', "Content-Transfer-Encoding: base64","",
      ...(m.xlsx.base64.match(/.{1,76}/g) ?? []), "--"+boundary+"--",""] : []),
  ].join("\r\n");
  return { id, to, from, data };
}

export async function submitLocal(m: Message) {
  const target = smtpTarget();
  if (!target) throw new Error("VDS indisponible");
  const mail = prepareMail(m);
  await new Promise<void>((resolve, reject) => {
    const curl = process.platform === "win32"
      ? join(process.env.SystemRoot || "C:\\Windows", "System32", "curl.exe")
      : "/usr/bin/curl";
    const child = spawn(curl, ["-q", "--silent", "--noproxy", "*",
      "--max-time", "15", ...target,
      "--mail-from", mail.from, "--mail-rcpt", mail.to, "--upload-file", "-"],
      { stdio: ["pipe", "ignore", "ignore"], windowsHide: true, env: {} });
    child.once("error", reject);
    child.stdin.once("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error("SMTP")));
    child.stdin.end(mail.data);
  });
  return mail.id;
}

export function validPdf(s:string) {
  if (!s || s.length > 2800000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return false;
  const b = Buffer.from(s,"base64");
  return b.toString("base64") === s && b.subarray(0,5).toString() === "%PDF-" &&
    b.subarray(-1024).toString("latin1").trimEnd().endsWith("%%EOF");
}

/** Pièce jointe XLSX : nom sûr, base64 valide, en-tête ZIP et taille bornée. */
export function validXlsx(attachment: { filename: string; base64: string }) {
  const { filename, base64 } = attachment;
  if (!/^[A-Za-z0-9_-]+\.xlsx$/.test(filename)) return false;
  if (!base64 || base64.length > 4000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  const b = Buffer.from(base64, "base64");
  return b.toString("base64") === base64 && b.subarray(0, 2).toString("latin1") === "PK";
}
