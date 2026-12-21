import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AdminDownloads, Installation } from "./AndroidDownloads";

const language = vi.hoisted(() => ({ locale: "fr", t: (key: string) => key }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => language }));

it.each(["fr", "tr", "en", "ar", "ru", "uk"])("keeps both protected downloads and local help in %s", locale => {
  language.locale = locale;
  const html = renderToStaticMarkup(<AdminDownloads />);
  expect(html.match(/<a /g)).toHaveLength(2);
  expect(html).toContain('href="/api/admin/mobile/latest.apk" download="semel-stock.apk"');
  expect(html).toContain('href="/api/admin/mobile/client/latest.apk" download="semel-client.apk"');
  expect(html).not.toContain('href="/api/mobile/');
  const help = renderToStaticMarkup(<Installation />);
  expect(help.match(/<li /g)).toHaveLength(3);
  expect(help).not.toContain("/api/admin/");
});
