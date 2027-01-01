"""Integration check for the mail aliases using the local production image.

Run with python -B scripts/check-roundcube-caddy.py. No application, DNS,
published port, credentials or external connection. Requires cached Caddy.
"""
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
ALIASES = ("mail.semelsavunma.com", "mail.semelsavunma.com.tr", "webmail.semelsavunma.com.tr")
CASES = {
    "GET /": 302, "HEAD /": 302, "POST /": 404, "GET /roundcube/": 404,
    "GET /?_task=login": 404, "HEAD /?name": 404, "GET /?a=b&b=c": 404,
}


def main():
    source = (ROOT / "Caddyfile.production").read_text(encoding="utf-8")
    image = re.search(r"^    image: (caddy:[\w.-]+)$",
                      (ROOT / "docker-compose.production.yml").read_text(), re.M)
    if not image:
        raise RuntimeError("Missing Caddy image")
    config = "{\n admin off\n auto_https off\n}\n"
    for header in ("(semel_mail_entry)", ", ".join(ALIASES[:2]), ALIASES[2]):
        block = re.search("^" + re.escape(header) + r" (\{\n.*?^\})", source, re.M | re.S)
        if not block:
            raise RuntimeError("Missing host or snippet")
        if not header.startswith("("):
            header = ", ".join("http://" + host + ":8947" for host in header.split(", "))
        config += header + " " + block[1] + "\n"

    script = r"""
set -eu
cat >/tmp/Caddyfile
caddy validate --config /tmp/Caddyfile >&2
caddy run --config /tmp/Caddyfile >&2 &
sleep 1
hosts=$1
shift
for host in $hosts; do
  for req in "$@"; do
    echo '---case---'
    (printf '%s HTTP/1.1\r\nHost: %s\r\nConnection: close\r\n\r\n' "$req" "$host"; sleep 0.2) | nc -w3 127.0.0.1 8947
  done
done
"""
    result = subprocess.run(
        ["docker", "run", "--rm", "-i", "--network=none", "--pull=never", image[1],
         "sh", "-c", script, "smoke", " ".join(ALIASES), *CASES],
        input=config, text=True, capture_output=True, timeout=60, check=True,
    )
    responses = result.stdout.split("---case---\n")[1:]
    if len(responses) != len(CASES) * len(ALIASES):
        raise RuntimeError("Missing responses")
    for host in ALIASES:
        for request, status in CASES.items():
            lines = responses.pop(0).splitlines()
            locations = [line for line in lines if line.lower().startswith("location:")]
            target = ["Location: https://webmail.semelsavunma.com/"] if status == 302 else []
            if (not lines or not lines[0].startswith(f"HTTP/1.1 {status} ")
                    or locations != target or "Cache-Control: no-store" not in lines
                    or "Referrer-Policy: no-referrer" not in lines):
                raise RuntimeError(f"Unexpected response for {host} {request}: {lines[:8]}")
        print(f"{host} OK ({len(CASES)} requests)")


if __name__ == "__main__":
    main()
