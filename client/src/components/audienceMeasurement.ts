// External audience collection is disabled pending an independently approved
// provider configuration. Consent alone never creates a new data flow.
const disableKey = "ga-disable-G-CW04C11105";
type Browser = Window & { [disableKey]?: boolean };
type Page = Pick<Location, "origin" | "pathname">;

/** Institutional routes only; no catalogue, searches, account or order paths. */
export function publicPage({ origin, pathname }: Page) {
  if (origin !== "https://semelsavunma.com" && origin !== "https://www.semelsavunma.com") return;
  if (!/^\/(tr|fr|ar|en|ru|uk)\/(iletisim|yasal\/(gizlilik-ve-guvenlik|kvkk))\/?$/.test(pathname)) return;
  return origin + pathname;
}

export function updateAudienceMeasurement(_allowed: boolean, _location: Page) {
  (window as Browser)[disableKey] = true;
  // Remove only legacy measurement cookies. Never clear session/preference cookies.
  for (const part of document.cookie.split(";")) {
    const name = part.trim().split("=")[0];
    if (name !== "_ga" && !/^_ga_[A-Z0-9]+$/.test(name)) continue;
    document.cookie = name + "=; Path=/; Max-Age=0";
    const host = window.location?.hostname;
    if (host === "semelsavunma.com" || host === "www.semelsavunma.com")
      document.cookie = name + "=; Path=/; Max-Age=0; Domain=semelsavunma.com";
  }
}
