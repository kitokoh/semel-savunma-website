import { createServer, type Socket } from "node:net";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { defaultGreetingsCampaign, type GreetingsCandidate } from "@shared/greetings-campaign";
import { createGreetingsSendService, memoryLog } from "./greetings-campaign-service";
import { captureGreetingsTransport } from "./greetings-campaign-transport";

/**
 * Chaîne complète sur la boîte de capture locale : un écouteur SMTP jetable
 * sur 127.0.0.1, aucune base, aucune clé, aucun destinataire extérieur.
 * Deux messages distincts doivent partir, pas plus.
 */

const NOW = new Date("2026-12-30T10:00:00.000Z");

const candidate = (over: Partial<GreetingsCandidate> & Pick<GreetingsCandidate, "email">): GreetingsCandidate => ({
  source: "optIn", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form",
  subscribed: true, unsubscribedAt: null, refused: false, ...over,
});

const fixture: GreetingsCandidate[] = [
  candidate({ email: "abonne@example.test", source: "newsletter" }),
  candidate({ email: "client-consentant@example.test", source: "optIn", locale: "tr" }),
  candidate({ email: "abonne@example.test", source: "newsletter" }),
  candidate({ email: "desinscrit@example.test", unsubscribedAt: "2026-12-15T09:00:00.000Z" }),
  candidate({ email: "adresse-invalide", source: "manual" }),
  candidate({ email: "sans-accord@example.test", consentAt: null, consentSource: null, subscribed: false }),
];

/** Écouteur SMTP minimal : mémorise les lignes de chaque session. */
function loopbackCapture() {
  const lines: string[] = [];
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.setEncoding("utf8");
    socket.write("220 loopback\r\n");
    let buffered = "";
    let body = false;
    socket.on("data", (chunk: string) => {
      buffered += chunk;
      while (buffered.includes("\r\n")) {
        const index = buffered.indexOf("\r\n");
        const line = buffered.slice(0, index);
        buffered = buffered.slice(index + 2);
        lines.push(line);
        if (body && line !== ".") continue;
        body = line === "DATA";
        if (line === "QUIT") socket.end("221 done\r\n");
        else socket.write(body ? "354 ready\r\n" : "250 ok\r\n");
      }
    });
  });
  return {
    lines,
    async listen() {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve());
      });
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("No test listener");
      return address.port;
    },
    close() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}

let capture: ReturnType<typeof loopbackCapture>;

beforeEach(async () => {
  capture = loopbackCapture();
  const port = await capture.listen();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("VDS_MAIL_ENABLED", "false");
  vi.stubEnv("LOCAL_SMTP_ENABLED", "true");
  vi.stubEnv("SMTP_HOST", "127.0.0.1");
  vi.stubEnv("SMTP_PORT", String(port));
  for (const key of ["SMTP_USER", "SMTP_PASS", "SMTP_STARTTLS", "SMTP_SECURE"]) vi.stubEnv(key, undefined);
});

afterEach(() => {
  capture.close();
  vi.unstubAllEnvs();
});

describe("campagne de vœux vers la capture locale", () => {
  test("deux messages distincts seulement, un par éligible", async () => {
    const service = createGreetingsSendService({
      now: () => NOW,
      transport: captureGreetingsTransport,
      log: memoryLog(),
      candidates: async () => fixture,
    });

    const outcome = await service.send({
      campaignId: "voeux-2027",
      ...defaultGreetingsCampaign(),
      mode: "send",
      confirmation: { campaignId: "voeux-2027", volume: 2, confirmNamed: true },
      idempotencyKey: "clic-capture-1",
    });

    expect(outcome).toMatchObject({ status: "sent", sent: 2, failed: 0 });
    const recipients = capture.lines.filter((line) => line.startsWith("RCPT TO:"));
    expect(recipients).toHaveLength(2);
    expect(recipients).toEqual([
      "RCPT TO:<abonne@example.test>",
      "RCPT TO:<client-consentant@example.test>",
    ]);
    expect(capture.lines.filter((line) => line === "DATA")).toHaveLength(2);
    expect(capture.lines.some((line) => line.startsWith("AUTH "))).toBe(false);
  }, 30_000);

  test("la double validation ne renvoie rien", async () => {
    const service = createGreetingsSendService({
      now: () => NOW,
      transport: captureGreetingsTransport,
      log: memoryLog(),
      candidates: async () => fixture,
    });
    const request = {
      campaignId: "voeux-2027",
      ...defaultGreetingsCampaign(),
      mode: "send" as const,
      confirmation: { campaignId: "voeux-2027", volume: 2, confirmNamed: true as const },
      idempotencyKey: "clic-capture-2",
    };

    await service.send(request);
    const second = await service.send(request);

    expect(second).toEqual({ status: "duplicate", deliveries: [], sent: 0 });
    expect(capture.lines.filter((line) => line.startsWith("RCPT TO:"))).toHaveLength(2);
  }, 30_000);
});
