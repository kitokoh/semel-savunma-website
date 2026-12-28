import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readStoredSettings: vi.fn(),
  submitLocal: vi.fn(),
  localReady: vi.fn(),
}));

vi.mock("../cms", () => ({ readStoredSettings: mocks.readStoredSettings }));
vi.mock("./vds-mail", () => ({
  automatic: "no-reply@semelsavunma.com.tr",
  commercial: "contact@semelsavunma.com.tr",
  localReady: mocks.localReady,
  submitLocal: mocks.submitLocal,
}));

import { sendQuoteNotification, sendReturnNotification, mailPreferences } from "./email";

const quote = {
  fullName: "Test User",
  email: "test@example.test",
  message: "Demande de test",
  locale: "fr",
  reference: "Q-1",
};

const ret = {
  email: "test@example.test",
  orderReference: "CMD-1",
  kind: "return" as const,
  locale: "fr",
  reference: "R-1",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.localReady.mockReturnValue(true);
  mocks.submitLocal.mockResolvedValue("msg-1");
  mocks.readStoredSettings.mockResolvedValue({});
});

test("a disabled quote channel never calls the transport", async () => {
  mocks.readStoredSettings.mockResolvedValue({ "email.notify.quotes": "false" });
  const outcome = await sendQuoteNotification(quote);
  expect(outcome).toMatchObject({ sent: false, reason: "disabled" });
  expect(mocks.submitLocal).not.toHaveBeenCalled();
});

test("a disabled return channel never calls the transport", async () => {
  mocks.readStoredSettings.mockResolvedValue({ "email.notify.returns": "false" });
  const outcome = await sendReturnNotification(ret);
  expect(outcome).toMatchObject({ sent: false, reason: "disabled" });
  expect(mocks.submitLocal).not.toHaveBeenCalled();
});

test("an enabled channel sends to the configured office recipient only", async () => {
  mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "contact@semelsavunma.com.tr" });
  const outcome = await sendQuoteNotification(quote);
  expect(outcome).toEqual({ sent: true, id: "msg-1" });
  expect(mocks.submitLocal).toHaveBeenCalledOnce();
  expect(mocks.submitLocal.mock.calls[0][0].to).toEqual(["contact@semelsavunma.com.tr"]);
});

test("an unconfigured transport reports not_configured without sending", async () => {
  mocks.localReady.mockReturnValue(false);
  const outcome = await sendQuoteNotification(quote);
  expect(outcome).toMatchObject({ sent: false, reason: "not_configured" });
  expect(mocks.submitLocal).not.toHaveBeenCalled();
});

test("mail preferences default to enabled and reject unknown office recipients", async () => {
  mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "attacker@example.test" });
  const prefs = await mailPreferences();
  expect(prefs.recipient).toBe("");
  expect(prefs.notifyQuotes).toBe(true);
});
