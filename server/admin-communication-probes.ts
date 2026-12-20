import { request } from "node:http";
import { connect } from "node:tls";
import { z } from "zod";
import type { ProbeResults } from "@shared/admin-communication";

const imapsHost = "mail.semelsavunma.com.tr";
const limit = 4_000;
const resultLimit = 16_384;

type BridgeResult<T> = { status: "ready"; data: T } | { status: "unavailable" | "notConfigured" };

async function bridgeRead<T>(action: string, schema: z.ZodType<T>): Promise<BridgeResult<T>> {
  const path = process.env.SEMEL_MAIL_BRIDGE;
  if (!path) return { status: "notConfigured" };
  return new Promise<BridgeResult<T>>((resolve) => {
    const payload = JSON.stringify({ action });
    const req = request({ socketPath: path, method: "POST", path: "/",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) },
    }, res => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", data => {
        body += data;
        if (body.length > resultLimit) res.destroy(new Error("limit"));
      });
      res.on("error", () => finish({ status: "unavailable" }));
      res.on("end", () => {
        try {
          if (res.statusCode === 200 && body.length <= resultLimit)
            return finish({ status: "ready", data: schema.parse(JSON.parse(body)) });
        } catch { /* malformed status becomes unavailable, not an exception */ }
        finish({ status: "unavailable" });
      });
    });
    const timeout = setTimeout(() => {
      req.destroy();
      finish({ status: "unavailable" });
    }, limit);
    function finish(result: BridgeResult<T>) { clearTimeout(timeout); resolve(result); }
    req.on("error", () => finish({ status: "unavailable" }));
    req.end(payload);
  });
}

// Real transport capability, not a mailbox read: no login, SELECT, FETCH or
// message. Fixed first-party host, certificate verification, short timeout.
export function probeImaps(): Promise<"ready" | "unavailable"> {
  return new Promise(resolve => {
    const socket = connect({ host: imapsHost, port: 993, servername: imapsHost, rejectUnauthorized: true,
      minVersion: "TLSv1.2",
    });
    const timer = setTimeout(() => finish("unavailable"), limit);
    let read = 0, buffer = "", greeting = false, capability = false;
    let finished = false;
    function finish(result: "ready" | "unavailable") {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    }
    socket.setEncoding("utf8");
    socket.on("error", () => finish("unavailable"));
    socket.on("close", () => finish("unavailable"));
    socket.on("data", (data: string) => {
      read += data.length;
      if (read > resultLimit) return finish("unavailable");
      buffer += data;
      for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
        const line = buffer.slice(0, end).replace(/\r$/, "");
        buffer = buffer.slice(end + 1);
        if (!greeting) {
          if (!/^\* OK\b/i.test(line) || !socket.authorized) return finish("unavailable");
          greeting = true;
          socket.write("cc01 CAPABILITY\r\n");
          continue;
        }
        if (/^\* CAPABILITY\b/i.test(line)) capability = true;
        if (/^cc01 /i.test(line)) return finish(/^cc01 OK\b/i.test(line) && capability ? "ready" : "unavailable");
      }
    });
  });
}

export async function probeCommunicationTransports(): Promise<ProbeResults> {
  const [bridge, imaps, notification] = await Promise.all([
    bridgeRead("communicationProbe", z.object({ smtp: z.boolean(), maildir: z.boolean() })),
    probeImaps().catch(() => "unavailable" as const),
    bridgeRead("inboxNotices", z.object({ generation: z.int().nonnegative(), info: z.int().nonnegative(), contact: z.int().nonnegative() })),
  ]);
  return {
    mailBridge: bridge.status === "ready" ? bridge.data.maildir ? "ready" : "unavailable" : bridge.status,
    smtp: bridge.status === "ready" ? bridge.data.smtp ? "ready" : "unavailable" : bridge.status,
    imaps,
    notification: notification.status,
  };
}
