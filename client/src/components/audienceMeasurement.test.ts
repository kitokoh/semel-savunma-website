import { readFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";
import { publicPage, updateAudienceMeasurement } from "./audienceMeasurement";

const origin = "https://semelsavunma.com";
const page = { origin, pathname: "/fr/iletisim" };
afterEach(() => vi.unstubAllGlobals());

test("no unconditional measurement script in the initial HTML", () => {
  expect(readFileSync("client/index.html", "utf8")).not.toMatch(/googletagmanager|gtag\(/);
});
test("only neutral institutional production URLs are eligible; strip query and hash", () => {
  for (const pathname of ["/en/admin", "/tr/giris", "/fr/hesabim/mobil", "/fr/urunler", "/fr/urun/fixture", "/fr/yasal/other", "/foo"]) {
    expect(publicPage({ origin, pathname })).toBeUndefined();
  }
  expect(publicPage({ ...page, origin: "http://localhost:3110" })).toBeUndefined();
  for (const locale of ["tr", "en", "fr", "ar", "ru", "uk"]) {
    expect(publicPage(new URL(origin + "/" + locale + "/iletisim?q=private#private")))
      .toBe(origin + "/" + locale + "/iletisim");
  }
});
test("neither missing consent nor opt-in starts an unconfigured external provider", () => {
  const appendChild = vi.fn();
  const createElement = vi.fn();
  const cookies: string[] = [];
  const browser = { dataLayer: [] as IArguments[], location: { hostname: "semelsavunma.com" } };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", {
    get cookie() { return "_ga=old; app_session_app=keep; _ga_CW04C11105=test"; },
    set cookie(value: string) { cookies.push(value); },
    createElement, head: { appendChild },
  });
  for (const allowed of [false, true, false]) updateAudienceMeasurement(allowed, page);
  expect(appendChild).not.toHaveBeenCalled();
  expect(createElement).not.toHaveBeenCalled();
  expect(browser.dataLayer).toHaveLength(0);
  expect(cookies).toContain("_ga=; Path=/; Max-Age=0");
  expect(cookies).toContain("_ga=; Path=/; Max-Age=0; Domain=semelsavunma.com");
  expect(cookies.join(" ")).not.toContain("app_session_app");
});
