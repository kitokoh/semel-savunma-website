import { createServer, type Socket } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commercial, localReady, submitLocal } from "./vds-mail";

describe("loopback SMTP capture", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VDS_MAIL_ENABLED", "false");
    vi.stubEnv("LOCAL_SMTP_ENABLED", "true");
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", "1025");
    for (const k of ["SMTP_USER", "SMTP_PASS", "SMTP_STARTTLS", "SMTP_SECURE"]) vi.stubEnv(k, undefined);
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    ["NODE_ENV", "production"], ["NODE_ENV", ""], ["LOCAL_SMTP_ENABLED", "false"],
    ["SMTP_HOST", "mail.example.invalid"], ["SMTP_HOST", "127.0.0.1.example.invalid"],
    ["SMTP_PORT", "25"], ["SMTP_PORT", "65536"], ["SMTP_PORT", "1025/path"],
    ["SMTP_USER", "test"], ["SMTP_PASS", "fake"], ["SMTP_SECURE", "true"], ["SMTP_STARTTLS", "true"],
  ])("refuses incompatible configuration %s=%s before connecting", async (key, value) => {
    vi.stubEnv(key, value);
    expect(localReady()).toBe(false);
    await expect(submitLocal({ to: ["qa@example.invalid"], subject: "Test", html: "Test" })).rejects.toThrow("VDS");
  });

  it("sends one threaded message to a disposable local listener, with the production sender unchanged", async () => {
    const lines: string[] = [];
    const sockets = new Set<Socket>();
    const server = createServer(socket => {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
      socket.setEncoding("utf8");
      socket.write("220 loopback\r\n");
      let buffered = "";
      let body = false;
      socket.on("data", chunk => {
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
    const id = "12345678-1234-4123-8123-123456789abc";
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => resolve());
      });
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("No test listener");
      vi.stubEnv("SMTP_PORT", String(address.port));
      const result = await submitLocal({ to: ["qa@example.invalid"], subject: "Demo", html: "<p>Example</p>", sales: true,
        quoteThread: { id, stage: "reply" } });
      expect(result).toBe("quote-" + id + "-reply@semelsavunma.com.tr");
      expect(lines.filter(line => line === "DATA")).toHaveLength(1);
      expect(lines).toContain("MAIL FROM:<" + commercial + ">");
      expect(lines).toContain("RCPT TO:<qa@example.invalid>");
      expect(lines).toContain("In-Reply-To: <quote-" + id + "-receipt@semelsavunma.com.tr>");
      expect(lines.some(line => line.startsWith("AUTH "))).toBe(false);
    } finally {
      for (const socket of sockets) socket.destroy();
      server.close();
    }
  }, 20_000);
});
