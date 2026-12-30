// Invoked only by test-quote-queue with the disposable PostgreSQL fixture.
// Exercise the MIME envelope with curl against a loopback-only SMTP sink.
// No DNS, external provider, VDS socket, customer or office mailbox is used.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";

export async function testContactReceipt({ contact, deliverNextQuote, prepareMail, read, now }) {
  assert.equal(contact.email, "semel@example.invalid");
  assert.equal(process.env.VDS_MAIL_ENABLED, "false");
  const received = [];
  let attempts = 0;
  const server = createServer(socket => {
    socket.on("error", () => socket.destroy());
    socket.setTimeout(10000, () => socket.destroy());
    socket.setEncoding("ascii");
    socket.write("220 local.test\r\n");
    let data = null, pending = "";
    socket.on("data", chunk => {
      pending += chunk;
      while (pending.includes("\r\n")) {
        const end = pending.indexOf("\r\n");
        const line = pending.slice(0, end);
        pending = pending.slice(end + 2);
        if (data !== null) {
          if (line !== ".") { data.push(line); continue; }
          attempts++;
          if (attempts === 1) socket.write("451 Try again later\r\n");
          else { received.push(data.join("\r\n")); socket.write("250 Accepted\r\n"); }
          data = null;
        } else if (/^QUIT$/i.test(line)) socket.end("221 Bye\r\n");
        else if (line === "DATA") { data = []; socket.write("354 Send data\r\n"); }
        else if (/^(EHLO |HELO |MAIL FROM:|RCPT TO:<semel@example\.invalid>)/i.test(line)) socket.write("250 OK\r\n");
        else socket.write("500 Unexpected command\r\n");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = "smtp://127.0.0.1:" + server.address().port;
    const deliver = async message => {
      const mail = prepareMail(message);
      assert.equal(mail.to, contact.email);
      const client = spawn(process.platform === "win32" ? "curl.exe" : "/usr/bin/curl", [
        "-q", "--silent", "--noproxy", "*", "--max-time", "10", "--url", url,
        "--mail-from", mail.from, "--mail-rcpt", mail.to, "--upload-file", "-",
      ], { stdio: ["pipe", "ignore", "ignore"] });
      client.stdin.on("error", () => {});
      client.stdin.end(mail.data);
      const [code] = await once(client, "close");
      if (code !== 0) throw new Error("Local SMTP rejected the receipt");
      return mail.id;
    };
    await deliverNextQuote(contact.id, deliver);
    assert.equal(attempts, 1);
    assert.equal(received.length, 0);
    assert.equal((await read(contact.id)).error_stage, "receipt");
    await now(contact.id);
    await Promise.all([deliverNextQuote(contact.id, deliver), deliverNextQuote(contact.id, deliver)]);
    assert.equal(attempts, 2);
    assert.equal(received.length, 1);
    assert.ok((await read(contact.id)).completed_at);
    assert.match(received[0], /To: semel@example\.invalid\r\n/);
    const html = Buffer.from(received[0].split("\r\n\r\n")[1], "base64").toString();
    assert.match(html, /Demande bien reçue/);
    assert.ok(html.includes(contact.id.slice(0,6).toUpperCase()));
    assert.doesNotMatch(html, /DO-NOT-RELAY/);
    console.log("Contact #193: local SMTP rejected once, concurrent retries delivered exactly one localized receipt.");
  } finally {
    server.close();
  }
}
