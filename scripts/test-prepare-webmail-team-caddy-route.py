#!/usr/bin/env python3
import hashlib
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    "prepare_webmail", Path(__file__).with_name("prepare-webmail-team-caddy-route.py")
)
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
SOURCE = f'{p.AUTH} {{\n  header X-Frame-Options "DENY"\n}}\n\n{p.NAME} {{\n  header X-Frame-Options "DENY"\n}}\n'.encode()
BASE = b"example.test {\n  respond 404\n}\n"


class Assembly(unittest.TestCase):
    def setUp(self):
        self.original = p.SOURCE_SHA
        p.SOURCE_SHA = hashlib.sha256(SOURCE).hexdigest()

    def tearDown(self):
        p.SOURCE_SHA = self.original

    def test_exact_source_and_base(self):
        out = p.assemble(BASE, SOURCE, p.TOKEN)
        self.assertTrue(out.startswith(BASE))
        self.assertEqual(out.count(b'DENY'), 1)
        self.assertEqual(out.count(b'SAMEORIGIN'), 1)

    def test_browser_aliases_and_private_gateway(self):
        deployed = (Path(__file__).resolve().parents[1] / "Caddyfile.production").read_bytes().replace(b"\r\n", b"\n")
        self.assertIn(b"mail.semelsavunma.com, mail.semelsavunma.com.tr {", deployed)
        self.assertIn(b"method GET HEAD\n    path /", deployed)
        self.assertIn(b"redir @open_mail https://semelsavunma.com/tr/admin/mailbox 302\n", deployed)
        self.assertEqual(deployed.count(p.FALLBACK), 1)
        out = p.assemble(deployed, SOURCE, p.TOKEN)
        self.assertNotIn(p.FALLBACK, out)
        self.assertIn(p.START, out)
        self.assertEqual(p.assemble(out, SOURCE, p.TOKEN), out)
        for bad in (deployed + p.FALLBACK, deployed.replace(p.FALLBACK, p.FALLBACK.replace(b"import", b"#import")), out + p.FALLBACK):
            with self.assertRaises(ValueError):
                p.assemble(bad, SOURCE, p.TOKEN)

    def test_idempotency(self):
        out = p.assemble(BASE, SOURCE, p.TOKEN)
        unrelated = b"\nother.example { respond 404 }\n"
        self.assertEqual(p.assemble(out + unrelated, SOURCE, p.TOKEN), out + unrelated)

    def test_fail_closed(self):
        out = p.assemble(BASE, SOURCE, p.TOKEN)
        for badbase, source, token in [
            (BASE, SOURCE + b" ", p.TOKEN),
            (BASE, SOURCE, b"wrong"),
            (BASE + p.NAME.encode(), SOURCE, p.TOKEN),
            (out * 2, SOURCE, p.TOKEN),
            (out.replace(b"SAMEORIGIN", b"DENY"), SOURCE, p.TOKEN),
        ]:
            with self.subTest(badbase=badbase[:20]), self.assertRaises(ValueError):
                p.assemble(badbase, source, token)


class Policy(unittest.TestCase):
    fixture = f"""
server:
  address: 'unix:///run/semel-webmail-team/auth.sock'
totp:
  disable: false
access_control:
  default_policy: deny
  rules:
    - domain: {p.NAME}
      subject: ['group:semel-webmail']
      policy: two_factor
session:
  cookies:
    - name: semel_webmail_gate
      domain: {p.NAME}
      authelia_url: https://{p.AUTH}
""".encode()

    def test_exact_policy(self):
        p.policy_ok(self.fixture)

    def test_reject_downgrades_or_duplicate_yaml(self):
        for bad in [
            self.fixture.replace(b"two_factor", b"one_factor"),
            self.fixture.replace(b"default_policy: deny", b"default_policy: bypass"),
            self.fixture.replace(b"group:semel-webmail", b"group:other"),
            self.fixture.replace(b"disable: false", b"disable: true"),
            self.fixture.replace(b"unix:///run/semel-webmail-team/auth.sock", b"tcp://0.0.0.0:9091"),
            self.fixture.replace(b"name: semel_webmail_gate", b"name: other"),
            self.fixture + b"\naccess_control: {}\n",
        ]:
            with self.assertRaises(Exception):
                p.policy_ok(bad)


if __name__ == "__main__":
    unittest.main()
