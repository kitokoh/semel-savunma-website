const measurementId = "G-CW04C11105";
const disableKey = "ga-disable-G-CW04C11105";
type Browser = Window & { dataLayer?: IArguments[]; [disableKey]?: boolean };
type Page = Pick<Location, "origin" | "pathname">;
let initialized = false;
let lastPage: string | undefined;

/** Never queue private routes, form parameters, URL fragments or login links. */
export function publicPage({ origin, pathname }: Page) {
  if (origin !== "https://semelsavunma.com.tr" && origin !== "https://www.semelsavunma.com.tr") return;
  if (!/^\/(tr|fr|ar|en|ru|uk)(\/(kurumsal|kabiliyetler|urunler|iletisim|blog|yasal|urun)(\/[\w.-]+)?)?\/?$/.test(pathname)) return;
  return origin + pathname;
}

function tag(..._args: unknown[]) {
  const browser = window as Browser;
  (browser.dataLayer ??= []).push(arguments);
}

function forgetCookies() {
  for (const part of document.cookie.split(";")) {
    const name = part.trim().split("=")[0];
    if (name !== "_ga" && name !== "_ga_CW04C11105") continue;
    for (const domain of ["", "; Domain=semelsavunma.com.tr", "; Domain=www.semelsavunma.com.tr"]) {
      document.cookie = name + "=; Path=/; Max-Age=0" + domain;
    }
  }
}

export function updateAudienceMeasurement(allowed: boolean, location: Page) {
  const browser = window as Browser;
  const page = allowed ? publicPage(location) : undefined;
  if (!page) {
    browser[disableKey] = true;
    if (initialized && lastPage) tag("consent", "update", { analytics_storage: "denied" });
    if (!allowed) forgetCookies();
    lastPage = undefined;
    return;
  }
  if (page === lastPage) return;
  browser[disableKey] = false;
  if (!initialized) {
    initialized = true;
    tag("consent", "default", { analytics_storage: "granted", ad_storage: "denied",
      ad_user_data: "denied", ad_personalization: "denied" });
    tag("js", new Date());
    tag("config", measurementId, {
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      page_location: page, page_referrer: "", cookie_expires: 15552000, cookie_update: false,
    });
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
    document.head.appendChild(script);
  } else if (!lastPage) {
    tag("consent", "update", { analytics_storage: "granted" });
  }
  tag("event", "page_view", { page_location: page, page_referrer: lastPage ?? "", send_to: measurementId });
  lastPage = page;
}
