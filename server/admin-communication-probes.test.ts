import { beforeEach, expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { connect } from "node:tls";
import { probeImaps } from "./admin-communication-probes";

vi.mock("node:tls",()=>({connect:vi.fn()}));
beforeEach(()=>vi.clearAllMocks());

function socketFixture(authorized: boolean) {
  const socket = Object.assign(new EventEmitter(), {authorized, setEncoding:vi.fn(), destroy:vi.fn(), write:vi.fn()});
  vi.mocked(connect).mockReturnValue(socket as unknown as ReturnType<typeof connect>);
  return socket;
}

test("IMAPS capability test uses verified TLS on the first-party host and issues no auth or reads",async()=>{
  const socket = socketFixture(true);
  const pending = probeImaps();
  expect(connect).toHaveBeenCalledWith(expect.objectContaining({
    host:"mail.semelsavunma.com.tr", port:993, rejectUnauthorized:true, minVersion:"TLSv1.2",
  }));
  socket.emit("data","* OK Dovecot ready\r\n");
  expect(socket.write).toHaveBeenCalledExactlyOnceWith("cc01 CAPABILITY\r\n");
  socket.emit("data","* CAPABILITY IMAP4rev1\r\ncc01 OK Capability complete\r\n");
  expect(await pending).toBe("ready");
  expect(socket.destroy).toHaveBeenCalledOnce();
});

test("unauthorized TLS and incomplete capabilities never report reachability",async()=>{
  const untrusted = socketFixture(false);
  const initial = probeImaps();
  untrusted.emit("data","* OK untrusted\r\n");
  expect(await initial).toBe("unavailable");
  expect(untrusted.write).not.toHaveBeenCalled();
  const invalid = socketFixture(true);
  const incomplete = probeImaps();
  invalid.emit("data","* OK Dovecot ready\r\ncc01 NO capability forbidden\r\n");
  expect(await incomplete).toBe("unavailable");
});
