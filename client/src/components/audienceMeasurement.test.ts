import { readFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";
import { publicPage, updateAudienceMeasurement } from "./audienceMeasurement";

const origin = "https://semelsavunma.com.tr";
const page = { origin, pathname: "/fr/urunler" };
afterEach(() => vi.unstubAllGlobals());

test("no unconditional measurement script in the initial HTML", () => {
  expect(readFileSync("client/index.html", "utf8")).not.toMatch(/googletagmanager|gtag\(/);
});

test("only public production URLs are eligible", () => {
  for (const pathname of ["/en/admin", "/tr/giris", "/fr/hesabim/mobil", "/fr/sifre-sifirla", "/tr/admin/mailbox", "/foo"]) {
    expect(publicPage({ origin, pathname })).toBeUndefined();
  }
  expect(publicPage({ ...page, origin: "http://localhost:3110" })).toBeUndefined();
  for (const locale of ["tr", "en", "fr", "ar", "ru", "uk"]) {
    expect(publicPage(new URL(origin + "/" + locale + "/urun/EX-1?q=private#private")))
      .toBe(origin + "/" + locale + "/urun/EX-1");
  }
});

test("opt-in loads once, and withdrawal stops measurement and clears only GA cookies", () => {
  const appendChild = vi.fn();
  const cookies: string[] = [];
  const browser = { dataLayer: [] as IArguments[], "ga-disable-G-CW04C11105": false };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", {
    get cookie() { return "_ga=old; app_session_app=keep; _ga_CW04C11105=test"; },
    set cookie(value: string) { cookies.push(value); },
    createElement: () => ({}), head: { appendChild },
  });
  updateAudienceMeasurement(false, page);
  updateAudienceMeasurement(true, { origin, pathname: "/tr/admin" });
  expect(appendChild).not.toHaveBeenCalled();
  expect(browser.dataLayer).toHaveLength(0);
  updateAudienceMeasurement(true, page);
  updateAudienceMeasurement(true, page);
  expect(appendChild).toHaveBeenCalledTimes(1);
  expect(browser.dataLayer.filter(event => event[1] === "page_view")).toHaveLength(1);
  updateAudienceMeasurement(true, { origin, pathname: "/fr/hesabim" });
  expect(browser["ga-disable-G-CW04C11105"]).toBe(true);
  expect(JSON.stringify(browser.dataLayer)).not.toContain("hesabim");
  updateAudienceMeasurement(true, page);
  expect(browser["ga-disable-G-CW04C11105"]).toBe(false);
  cookies.length = 0;
  updateAudienceMeasurement(false, page);
  expect(browser["ga-disable-G-CW04C11105"]).toBe(true);
  expect(cookies).toContain("_ga=; Path=/; Max-Age=0");
  expect(cookies.join(" ")).not.toContain("app_session_app");
  expect(appendChild).toHaveBeenCalledTimes(1);
});
