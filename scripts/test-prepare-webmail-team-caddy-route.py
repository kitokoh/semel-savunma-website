#!/usr/bin/env python3
"""Recette BB (#191) : préparation de la route webmail d'équipe, fichiers temporaires seuls.

Aucun chemin réel n'est lu ni écrit : les scénarios manipulent un Caddyfile
fictif dans un dossier temporaire. Les blocs de sites du fichier de production
versionné servent de fixture en lecture seule (données fictives, aucun secret).
"""
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import sys
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "prepare_webmail", Path(__file__).with_name("prepare-webmail-team-caddy-route.py")
)
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
SOURCE = f'{p.AUTH} {{\n  header X-Frame-Options "DENY"\n}}\n\n{p.NAME} {{\n  header X-Frame-Options "DENY"\n}}\n'.encode()
BASE = b"example.test {\n  respond 404\n}\n"


def deployed_bytes():
    """Fichier de production du dépôt, normalisé en LF, sans aucune écriture."""
    return (Path(__file__).resolve().parents[1] / "Caddyfile.production").read_bytes().replace(b"\r\n", b"\n")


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
        deployed = deployed_bytes()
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


class RecetteBB(unittest.TestCase):
    """Scénarios de la recette BB (#191), sur un Caddyfile fictif en dossier temporaire."""

    def setUp(self):
        self.original = p.SOURCE_SHA
        p.SOURCE_SHA = hashlib.sha256(SOURCE).hexdigest()
        self.scratch = tempfile.TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.root = Path(self.scratch.name)
        self.release = self.root / "Caddyfile.production"
        self.base = deployed_bytes()

    def tearDown(self):
        p.SOURCE_SHA = self.original

    def write(self, content):
        self.release.write_bytes(content)
        return self.release

    def apply(self):
        """Même geste que run() : candidat calculé, écriture par fichier temporaire voisin."""
        candidate = p.assemble(self.release.read_bytes(), SOURCE, p.TOKEN)
        fd, tmp = tempfile.mkstemp(prefix=".webmail-route-", dir=self.release.parent)
        with os.fdopen(fd, "wb") as handle:
            handle.write(candidate)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, self.release)
        return candidate

    def test_deux_hotes_mail_com_et_com_tr_et_routes_du_site(self):
        self.write(self.base)
        out = self.apply()
        # Les deux hôtes mail .com et .com.tr restent servis par le même bloc.
        self.assertIn(b"mail.semelsavunma.com, mail.semelsavunma.com.tr {\n  import semel_mail_entry\n}\n", out)
        # Toutes les routes du site sont conservées à l'identique.
        for block in (
            b"semelsavunma.com, www.semelsavunma.com {",
            b"www.semelsavunma.com.tr, semelsavunma.com.tr {",
            b"(semel_mail_entry) {",
            b"(mailbox_upload_limit) {",
            b"(order_file_access) {",
            b"193.111.76.178 {",
            b"redir @open_mail https://semelsavunma.com/tr/admin/mailbox 302\n",
        ):
            self.assertIn(block, out)
        tail = out[out.index(b"193.111.76.178 {"):]
        self.assertTrue(tail.startswith(self.base[self.base.index(b"193.111.76.178 {"):]))
        # Le bloc approuvé est ajouté après le dernier site, sans toucher aux sites existants.
        self.assertTrue(out.endswith(p.END))
        self.assertGreater(out.index(p.START), out.index(b"193.111.76.178 {"))
        # Un seul bloc de route webmail, avec son garde-cadre.
        self.assertEqual(out.count(p.START), 1)
        self.assertEqual(out.count(p.END), 1)
        self.assertEqual(out.count(b'X-Frame-Options "SAMEORIGIN"'), 1)
        self.assertNotIn(p.FALLBACK, out)

    def test_absence_de_route_existante_ajoute_le_bloc(self):
        # Version précédente : la route webmail n'existe pas, seul l'alias mail subsiste.
        previous = self.base.replace(p.FALLBACK, b"\n")
        self.assertNotIn(p.NAME.encode(), previous)
        self.write(previous)
        out = self.apply()
        self.assertEqual(out.count(p.START), 1)
        self.assertIn(b"mail.semelsavunma.com, mail.semelsavunma.com.tr {", out)
        self.assertTrue(out.startswith(previous))
        self.assertEqual(p.assemble(out, SOURCE, p.TOKEN), out)

    def test_presence_de_route_existante_remplace_la_route_de_secours(self):
        self.write(self.base)
        out = self.apply()
        self.assertNotIn(p.FALLBACK, out)
        self.assertIn(p.START, out)
        self.assertIn(b'X-Frame-Options "SAMEORIGIN"', out)
        self.assertEqual(out.count(b'X-Frame-Options "DENY"'), 1)

    def test_execution_repetee(self):
        self.write(self.base)
        first = self.apply()
        second = self.apply()
        self.assertEqual(first, second)
        self.assertEqual(self.release.read_bytes(), first)
        self.assertEqual(first.count(p.START), 1)

    def test_retour_version_precedente_puis_reapplication(self):
        self.write(self.base)
        state = self.apply()
        self.write(self.base)
        self.assertEqual(self.release.read_bytes(), self.base)
        self.assertEqual(p.assemble(self.release.read_bytes(), SOURCE, p.TOKEN), state)
        self.assertEqual(self.apply(), state)

    def test_aucun_fichier_temporaire_ne_subsiste(self):
        self.write(self.base)
        self.apply()
        self.assertEqual([x.name for x in self.root.iterdir()], ["Caddyfile.production"])

    def test_cas_invalides(self):
        self.write(self.base)
        state = p.assemble(self.base, SOURCE, p.TOKEN)
        invalides = {
            "source_alteree": (self.base, SOURCE + b" "),
            "jeton_invalide": (self.base, SOURCE, b"SEMEL_WEBMAIL_TEAM_ROUTE_V2\n"),
            "hote_sans_route": (self.base.replace(p.FALLBACK, b"\nwebmail.semelsavunma.com.tr {\n  reverse_proxy autre:1234\n}\n"), SOURCE),
            "route_de_secours_doublee": (self.base + p.FALLBACK, SOURCE),
            "route_de_secours_commentee": (self.base.replace(p.FALLBACK, p.FALLBACK.replace(b"import", b"#import")), SOURCE),
            "bloc_deja_present_et_secours": (state + p.FALLBACK, SOURCE),
            "bloc_duplique": (state + state, SOURCE),
            "garde_cadre_altere": (state.replace(b"SAMEORIGIN", b"DENY"), SOURCE),
            "marqueur_fin_seul": (self.base + p.END.strip() + b"\n", SOURCE),
            "hote_uppercase": (b"WebMail.SEMELSAVUNMA.COM.TR {\n  respond 404\n}\n", SOURCE),
        }
        for name, (base, source, *rest) in invalides.items():
            token = rest[0] if rest else p.TOKEN
            with self.subTest(cas=name):
                with self.assertRaises(ValueError):
                    p.assemble(base, source, token)

    def test_base_vide_ou_sans_hote_webmail(self):
        # Aucune mention de l'hôte : le bloc est ajouté, rien d'autre n'est touché.
        for base in (b"", b"example.test {\n  respond 404\n}\n"):
            with self.subTest(base=base[:20]):
                out = p.assemble(base, SOURCE, p.TOKEN)
                self.assertEqual(out.count(p.START), 1)
                self.assertTrue(out.startswith(base))

    def test_arguments_invalides_de_run(self):
        # run() refuse tout argument qui n'est pas une release SEMEL, avant toute lecture.
        cases = ([], ["x"], ["a", "b"], ["/opt/semel/releases/" + "a" * 40 + "/autre.txt"])
        old = sys.argv
        try:
            for argv in cases:
                with self.subTest(argv=argv):
                    sys.argv = ["prepare-webmail-team-caddy-route.py"] + argv
                    with self.assertRaises(ValueError):
                        p.run()
        finally:
            sys.argv = old

    def test_chemin_de_release_valide_hors_hote(self):
        # Selon la plateforme, Path("/opt/semel/...") garde les séparateurs
        # (Linux : marqueur absent -> sortie sans erreur, aucun fichier réel lu)
        # ou les réécrit (Windows : ValueError avant toute lecture). Dans les
        # deux cas aucun fichier réel n'est modifié.
        old = sys.argv
        try:
            sys.argv = ["prepare-webmail-team-caddy-route.py", "/opt/semel/releases/" + "a" * 40 + "/Caddyfile.production"]
            with patch.object(p.os.path, "lexists", return_value=False) as marker:
                if os.name == "nt":
                    with self.assertRaises(ValueError):
                        p.run()
                    marker.assert_not_called()
                else:
                    p.run()
                    marker.assert_called_once()
        finally:
            sys.argv = old

    def test_lecture_fichier_proprietaire_si_posix(self):
        # Couvre read_owned() là où os.geteuid/O_NOFOLLOW existent (Linux) :
        # fichier temporaire root, mode exact, taille bornée, lien refusé.
        if not hasattr(os, "geteuid") or not hasattr(os, "O_NOFOLLOW"):
            self.skipTest("read_owned exige un système POSIX (os.geteuid, O_NOFOLLOW)")
        if os.geteuid() != 0:
            self.skipTest("Fixture réservée au conteneur Linux isolé")
        good = self.root / "good"
        good.write_bytes(b"abc")
        os.chmod(good, 0o644)
        self.assertEqual(p.read_owned(good, 0o644, 10), b"abc")
        for name, path, mode, size in [
            ("mauvais_mode", good, 0o600, 10),
            ("trop_grand", good, 0o644, 2),
        ]:
            with self.subTest(cas=name), self.assertRaises(ValueError):
                p.read_owned(path, mode, size)
        link = self.root / "lien"
        os.symlink(str(good), str(link))
        with self.assertRaises(ValueError):
            p.read_owned(link, 0o644, 10)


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
            self.fixture.replace(b"policy: two_factor", b"policy: two_factor\n    - domain: autre\n      subject: ['g']\n      policy: one_factor"),
        ]:
            with self.assertRaises(Exception):
                p.policy_ok(bad)

    def test_document_invalide(self):
        for bad in (b"", b"::: ["):
            with self.assertRaises(Exception):
                p.policy_ok(bad)


if __name__ == "__main__":
    unittest.main()
