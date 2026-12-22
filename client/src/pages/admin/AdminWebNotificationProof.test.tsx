import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import AdminWebNotificationProof from "./AdminWebNotificationProof";

const fixture = vi.hoisted(() => ({ locale:"fr", start:vi.fn(), read:vi.fn(), acknowledge:vi.fn() }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: fixture.locale }) }));
vi.mock("@/_core/trpc", () => ({ trpc: { useUtils: () => ({
  client: { communication: { startWebNotificationProof:{ mutate:fixture.start },
    readWebNotificationProof:{ mutate:fixture.read }, acknowledgeWebNotificationProof:{ mutate:fixture.acknowledge } } },
}) } }));

test("actual test control is accessible, runs nothing on mount and requests no recipient or content", () => {
  for (fixture.locale of LOCALES) {
    const markup = renderToStaticMarkup(<AdminWebNotificationProof />);
    expect(markup).toContain("<legend");
    expect(markup).toContain("<button type=\"button\"");
    expect(markup).toContain('role="status" aria-live="polite"');
    expect(markup).not.toMatch(/<input|<textarea|mailto:|>undefined</);
  }
  expect(fixture.start).not.toHaveBeenCalled();
  expect(fixture.read).not.toHaveBeenCalled();
  expect(fixture.acknowledge).not.toHaveBeenCalled();
});
