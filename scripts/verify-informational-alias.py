"""Read-only HTTPS acceptance check for SEMEL's informational sitemap and aliases."""
import argparse
from contextlib import closing
from http.client import HTTPSConnection
import xml.etree.ElementTree as ET

CANONICAL = "semelsavunma.com"
ALIASES = ("semelsavunma.com.tr", "www.semelsavunma.com.tr")
SITEMAP = "/sitemap-informations.xml"
POLICIES = ("gizlilik-ve-guvenlik", "kisisel-veriler-politikasi")
LANGUAGES = ("ar", "en", "fr", "ru", "tr", "uk")
PATHS = {f"/{locale}/yasal/{slug}" for locale in LANGUAGES for slug in POLICIES}


def check(*, connect=HTTPSConnection):
    origin = f"https://{CANONICAL}"
    expected = {origin + path for path in PATHS}
    with closing(connect(CANONICAL, timeout=8)) as conn:
        conn.request("GET", SITEMAP)
        response = conn.getresponse()
        if response.status != 200 or not (
            response.getheader("Content-Type") or ""
        ).lower().startswith("application/xml"):
            raise ValueError(f"Canonical sitemap: HTTP {response.status}, expected 200 with XML")
        xml = response.read(250_001)
        if len(xml) > 250_000:
            raise ValueError("Informational sitemap exceeded its verification size limit")
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        urls = [element.text for element in ET.fromstring(xml).findall("sm:url/sm:loc", ns)]
        if len(urls) != len(expected) or set(urls) != expected:
            raise ValueError(f"Canonical sitemap: expected exactly {len(expected)} approved .com URLs")

    probes = 0
    for host in ALIASES:
        with closing(connect(host, timeout=8)) as conn:
            for method in ("GET", "HEAD"):
                for path in sorted(PATHS | {SITEMAP}):
                    # Fixed normal host, strict HTTPS verification and no redirect following.
                    conn.request(method, path + "?ref=alias-check")
                    response = conn.getresponse()
                    if response.status != 301 or response.getheader("Location") != origin + path + "?ref=alias-check":
                        raise ValueError(f"{host} {method} {path}: HTTP {response.status}; exact canonical redirect not observed")
                    response.read(250_001)
                    probes += 1
    return len(urls), probes


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-live", action="store_true", required=True, help="run read-only public HTTPS probes")
    parser.parse_args()
    try:
        urls, redirects = check()
    except (OSError, ValueError, ET.ParseError) as error:
        parser.exit(1, f"Verification failed: {error}\n")
    print(f"Verified {urls} canonical sitemap URLs and {redirects} HTTPS 301 responses.")
