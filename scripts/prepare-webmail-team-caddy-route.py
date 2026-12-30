#!/usr/bin/env python3
"""Preserve already-approved SEMEL team webmail routes through release rollout.

This only prepares the not-yet-active release's Caddyfile. No host or Docker
API write; no mail messages, credentials, or other service configuration.
"""
import hashlib
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile

NAME = "webmail.semelsavunma.com.tr"
AUTH = "auth." + NAME
SOURCE_SHA = "c11d7b9d59dbed0a2de67149681e11e9867ccfb1f25bd7b760ea28b816fb6582"
TOKEN = b"SEMEL_WEBMAIL_TEAM_ROUTE_V1\n"
START = b"\n# SEMEL approved webmail team routes begin\n"
END = b"# SEMEL approved webmail team routes end\n"
FALLBACK = b"\nwebmail.semelsavunma.com.tr {\n  import semel_mail_entry\n}\n"


def assemble(base: bytes, source: bytes, token: bytes) -> bytes:
    """Reject altered source/marker and all conflicting pre-existing host text."""
    if token != TOKEN or hashlib.sha256(source).hexdigest() != SOURCE_SHA:
        raise ValueError("webmail owner marker or source invalid")
    # AUTH contains NAME; split on the anchored exact base-host line instead.
    marker = ("\n" + NAME + " {").encode()
    auth_prefix, separator, web_block = source.partition(marker)
    old = b'X-Frame-Options "DENY"'
    if not separator or auth_prefix.count(old) != 1 or web_block.count(old) != 1:
        raise ValueError("webmail route frame guard invalid")
    fixed = auth_prefix + separator + web_block.replace(old, b'X-Frame-Options "SAMEORIGIN"', 1)
    block = START + fixed + END
    # Replace only our exact fallback when the approved two-factor gateway
    # is installed. An unknown or duplicate route still blocks activation.
    if base.count(FALLBACK) == 1 and START not in base and END not in base:
        base = base.replace(FALLBACK, b"\n", 1)
    count = base.count(block)
    unrelated = base.replace(block, b"") if count == 1 else base
    if count > 1 or NAME.encode() in unrelated.lower() or START.strip() in unrelated or END.strip() in unrelated:
        raise ValueError("conflicting webmail route; do not overwrite")
    return base if count == 1 else base + block


def read_owned(path: Path, mode: int, size: int) -> bytes:
    """Require immutable parent scope plus root-owned, non-symlink regular file."""
    if path.resolve(strict=True) != path:
        raise ValueError("unexpected resolved file")
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as f:
        s = os.fstat(f.fileno())
        if not stat.S_ISREG(s.st_mode) or s.st_uid != 0 or stat.S_IMODE(s.st_mode) != mode or s.st_size > size:
            raise ValueError("unsafe file identity")
        content = f.read(size + 1)
        if len(content) != s.st_size:
            raise ValueError("file changed")
        return content


def policy_ok(document: bytes) -> None:
    """Parse only in host memory; no logging or error details containing secrets."""
    import yaml
    class Unique(yaml.SafeLoader):
        pass

    def mapping(loader, node):
        out = {}
        for k, v in node.value:
            key = loader.construct_object(k)
            if key in out:
                raise ValueError("duplicate YAML key")
            out[key] = loader.construct_object(v)
        return out

    Unique.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, mapping)
    d = yaml.load(document, Loader=Unique)
    if d["access_control"] != {
        "default_policy": "deny",
        "rules": [{"domain": NAME, "subject": ["group:semel-webmail"], "policy": "two_factor"}],
    }:
        raise ValueError("MFA policy mismatch")
    if d["server"]["address"] != "unix:///run/semel-webmail-team/auth.sock" or d["totp"]["disable"] is not False:
        raise ValueError("non-private auth or TOTP disabled")
    cookies = d["session"]["cookies"]
    if len(cookies) != 1 or cookies[0]["name"] != "semel_webmail_gate" or cookies[0]["domain"] != NAME or cookies[0]["authelia_url"] != "https://" + AUTH:
        raise ValueError("unexpected auth cookie")


def run() -> None:
    if len(sys.argv) != 2:
        raise ValueError("release activation required")
    release = Path(sys.argv[1])
    if not re.fullmatch(r"/opt/semel/releases/[0-9a-f]{40}/Caddyfile\.production", str(release)):
        raise ValueError("not a SEMEL release Caddyfile")
    marker = Path("/etc/semel-webmail-team/preserve-release-route")
    if not os.path.lexists(marker):
        print("Webmail preservation not opted in; release left unchanged.")
        return
    folder = marker.parent.stat(follow_symlinks=False)
    if os.geteuid() != 0 or not stat.S_ISDIR(folder.st_mode) or folder.st_uid != 0 or folder.st_mode & 0o022:
        raise ValueError("protected marker directory required")
    token = read_owned(marker, 0o600, 128)
    source = read_owned(marker.parent / "team-sites.caddy.example", 0o644, 65536)
    policy_ok(read_owned(marker.parent / "configuration.yml", 0o640, 262144))
    for service in ("semel-webmail-team", "semel-webmail-https-beta-03"):
        subprocess.run(["systemctl", "is-active", "--quiet", service], check=True, timeout=5,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    volume = Path("/var/lib/docker/volumes/semel_caddy_config/_data")
    for sock in (volume / "semel-webmail-team/auth.sock", volume / "semel-webmail-https-beta-03/edge.sock"):
        if not sock.is_socket():
            raise ValueError("private socket absent")
    cstat = release.stat(follow_symlinks=False)
    if not stat.S_ISREG(cstat.st_mode) or cstat.st_uid != 0 or cstat.st_mode & 0o022:
        raise ValueError("unsafe release file")
    base = read_owned(release, stat.S_IMODE(cstat.st_mode), 1_000_000)
    candidate = assemble(base, source, token)
    if candidate == base:
        print("Previously approved SEMEL webmail routes present in release; unchanged.")
        return
    if Path("/opt/semel/current").resolve() == release.parent.resolve():
        raise ValueError("refusing an active release file")
    # Use a same-directory temp file and compare before replacing; never modify
    # the current release's file or the Caddy admin API.
    fd, tmp = tempfile.mkstemp(prefix=".webmail-route-", dir=release.parent)
    try:
        with os.fdopen(fd, "wb") as f:
            os.fchmod(f.fileno(), stat.S_IMODE(cstat.st_mode))
            f.write(candidate)
            f.flush()
            os.fsync(f.fileno())
        if release.read_bytes() != base or Path("/opt/semel/current").resolve() == release.parent.resolve():
            raise ValueError("release changed during preparation")
        os.replace(tmp, release)
    finally:
        if os.path.lexists(tmp):
            os.unlink(tmp)
    print("Previously approved SEMEL webmail routes prepared in new release.")


if __name__ == "__main__":
    try:
        run()
    except Exception:
        print("WEBMAIL_RELEASE_PREFLIGHT_STOP: protected-route prerequisites not verified; no Caddy reload.", file=sys.stderr)
        sys.exit(1)
