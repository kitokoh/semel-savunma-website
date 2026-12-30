import { describe, expect, it } from "vitest";
import { normalizeActivityIp, USER_ACTIVITY_RETENTION_DAYS, userActivityEventFromAction } from "./userActivity";

describe("user activity helpers", () => {
  it("keeps one valid IP address from proxy headers", () => {
    expect(normalizeActivityIp("203.0.113.9, 10.0.0.1")).toBe("203.0.113.9");
    expect(normalizeActivityIp("203.0.113.9:443")).toBe("203.0.113.9");
    expect(normalizeActivityIp("[2001:db8::1]:443")).toBe("2001:db8::1");
    expect(normalizeActivityIp("::ffff:192.0.2.10")).toBe("192.0.2.10");
    expect(normalizeActivityIp("unknown")).toBeNull();
    expect(normalizeActivityIp("999.1.1.1")).toBeNull();
    expect(normalizeActivityIp("<script>")).toBeNull();
    expect(normalizeActivityIp(undefined)).toBeNull();
  });

  it("accepts valid IPv6 literals and rejects malformed ones or zone identifiers", () => {
    expect(normalizeActivityIp("2001:db8::1")).toBe("2001:db8::1");
    expect(normalizeActivityIp("2001:0db8:0000:0000:0000:0000:0000:0001")).toBe("2001:0db8:0000:0000:0000:0000:0000:0001");
    expect(normalizeActivityIp("fe80::1%eth0")).toBeNull();
    expect(normalizeActivityIp("2001:db8:::1")).toBeNull();
    expect(normalizeActivityIp("1:2:3")).toBeNull();
    expect(normalizeActivityIp("2001:db8::zzzz")).toBeNull();
    expect(normalizeActivityIp("[2001:db8::1")).toBeNull();
  });

  it("defines a bounded retention and only known auth events", () => {
    expect(USER_ACTIVITY_RETENTION_DAYS).toBe(90);
    expect(userActivityEventFromAction("auth.login")).toBe("login");
    expect(userActivityEventFromAction("auth.loginFailed")).toBe("loginFailed");
    expect(userActivityEventFromAction("auth.unknown")).toBeNull();
    expect(userActivityEventFromAction("product.update")).toBeNull();
  });
});
