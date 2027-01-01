#!/usr/bin/env python3
"""Recette EH (#191) : contrôle local du rattachement des boîtes .com.tr à Roundcube.

Le contrôle est **entièrement hors ligne** : les blocs de sites du
`Caddyfile.production` versionné servent de fixture en lecture seule, et les
réponses HTTP sont simulées par `FakeCaddy`. Aucun socket, aucun DNS, aucune
connexion TLS, aucun serveur n'est ouvert, aucune donnée réelle n'est lue.

Ce que le test prouve :
- les redirections GET et HEAD sans paramètres des alias `mail.` et `webmail.`
  `.com.tr` vers la page Roundcube, et le refus de POST et des chemins autres
  que `/` ;
- que la redirection ne transmet ni identité, ni paramètre, ni référence ;
- que la passerelle d'équipe avec double authentification reste prioritaire
  lorsqu'elle est déjà approuvée.

Ce que le test ne prouve pas, et ne prétend pas prouver : la page de connexion
Roundcube n'est pas une preuve d'accès IMAP ou SMTP aux boîtes du VDS. Le
script s'arrête donc sur ces prérequis manquants, listés explicitement.
"""
from __future__ import annotations

import importlib.util
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
CADDYFILE = ROOT / "Caddyfile.production"
PREPARE = ROOT / "scripts" / "prepare-webmail-team-caddy-route.py"

MAIL_ALIASES = ("mail.semelsavunma.com", "mail.semelsavunma.com.tr")
WEBMAIL_ALIAS = "webmail.semelsavunma.com.tr"
ROUNDCUBE = "https://webmail.semelsavunma.com/"

# Prérequis qu'aucun test local ne peut lever : ils exigent le VDS, ses
# journaux et un responsable habilité. Ils restent ouverts après ce lot.
MANQUANTS = (
    "rattachement Roundcube -> Dovecot du VDS : hôte IMAP réel, port, TLS et "
    "compte autorisé pour info@ et contact@",
    "soumission SMTP du webmail vers Postfix : hôte, port, AUTH et trace de "
    "livraison sans contenu de message",
    "propriétaire et autorisation de l'hébergement webmail.semelsavunma.com, "
    "distinct du VDS",
    "identifiants de test anonymisés, fournis par le responsable habilité "
    "hors dépôt : aucun secret n'entre dans ce dépôt",
    "double authentification de la passerelle d'équipe : politique Authelia "
    "et cookie de session, vérifiés côté serveur, pas ici",
)


def load_prepare():
    spec = importlib.util.spec_from_file_location("prepare_webmail", PREPARE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def caddyfile_text() -> str:
    """Lecture seule du fichier versionné, normalisé en LF."""
    return CADDYFILE.read_bytes().replace(b"\r\n", b"\n").decode("utf-8")


def mail_entry_block(text: str) -> str:
    """Extrait le bloc de site `(semel_mail_entry)`, seul porteur des alias."""
    match = re.search(r"^\(semel_mail_entry\) \{\n(.*?)^\}\n", text, re.M | re.S)
    if not match:
        raise AssertionError("snippet (semel_mail_entry) absent du Caddyfile")
    return match.group(1)


def host_block(text: str, header: str) -> str:
    """Extrait le bloc d'un hôte (ou d'une liste d'hôtes) par son en-tête."""
    pattern = r"^" + re.escape(header) + r" \{\n(.*?)^\}\n"
    match = re.search(pattern, text, re.M | re.S)
    if not match:
        raise AssertionError(f"bloc d'hôte absent : {header}")
    return match.group(1)


class FakeCaddy:
    """Interprète la seule grammaire utile du snippet : garde de méthode et redirection.

    Ne touche ni au réseau ni au système : reçoit une requête simulée et rend
    un statut et une éventuelle cible de redirection.
    """

    def __init__(self, snippet: str):
        self.methods = set()
        self.paths = set()
        self.bare_root = False
        self.target = None
        self.fallback = None
        for line in snippet.splitlines():
            stripped = line.strip()
            if stripped.startswith("method "):
                self.methods = set(stripped.split()[1:])
            elif stripped.startswith("path "):
                self.paths = set(stripped.split()[1:])
            elif stripped == 'expression `{http.request.uri} == "/"`':
                self.bare_root = True
            elif stripped.startswith("redir "):
                parts = stripped.split()
                self.target = parts[2]
            elif stripped.startswith("respond "):
                self.fallback = int(stripped.split()[1])

    def request(self, method: str, path: str, query: str = "") -> tuple[int, str | None]:
        if method in self.methods and path in self.paths and (not query or not self.bare_root):
            return 302, self.target
        return self.fallback or 404, None


class RedirectionsAlias(unittest.TestCase):
    """Destinations prouvées sans authentification, sur le Caddyfile versionné."""

    def setUp(self):
        self.text = caddyfile_text()
        self.caddy = FakeCaddy(mail_entry_block(self.text))

    def test_les_deux_alias_mail_partagent_le_meme_snippet(self):
        block = host_block(self.text, "mail.semelsavunma.com, mail.semelsavunma.com.tr")
        self.assertIn("import semel_mail_entry", block)
        self.assertEqual(self.text.count("import semel_mail_entry"), 2)

    def test_webmail_com_tr_utilise_le_meme_snippet(self):
        block = host_block(self.text, "webmail.semelsavunma.com.tr")
        self.assertIn("import semel_mail_entry", block)

    def test_get_et_head_sans_parametres_redirigent_vers_roundcube(self):
        for method in ("GET", "HEAD"):
            with self.subTest(method=method):
                status, target = self.caddy.request(method, "/")
                self.assertEqual(status, 302)
                self.assertEqual(target, ROUNDCUBE)

    def test_la_cible_ne_transmet_ni_identite_ni_parametre(self):
        _, target = self.caddy.request("GET", "/")
        self.assertNotIn("?", target)
        self.assertNotIn("#", target)
        self.assertNotIn("admin", target)
        self.assertNotIn("@", target)
        self.assertTrue(target.endswith("/"))

    def test_post_est_refuse(self):
        for method in ("POST", "PUT", "PATCH", "DELETE"):
            with self.subTest(method=method):
                status, target = self.caddy.request(method, "/")
                self.assertEqual(status, 404)
                self.assertIsNone(target)

    def test_les_autres_chemins_sont_refuses(self):
        for path in ("/?_task=login", "/?_task=mail", "/roundcube/", "/index.php"):
            with self.subTest(path=path):
                status, target = self.caddy.request("GET", path)
                self.assertEqual(status, 404)
                self.assertIsNone(target)

    def test_une_chaine_de_requete_est_refusee(self):
        for method in ("GET", "HEAD"):
            for query in ("?_task=login", "?name", "?a=1&b=2"):
                with self.subTest(method=method, query=query):
                    self.assertEqual(self.caddy.request(method, "/", query=query), (404, None))

    def test_en_tetes_de_garde_cache_et_referrer(self):
        snippet = mail_entry_block(self.text)
        self.assertIn('Cache-Control "no-store"', snippet)
        self.assertIn('Referrer-Policy "no-referrer"', snippet)

    def test_le_site_com_tr_ne_redirige_pas_vers_roundcube(self):
        block = host_block(self.text, "www.semelsavunma.com.tr, semelsavunma.com.tr")
        self.assertIn("redir https://semelsavunma.com{uri} permanent", block)
        self.assertNotIn("webmail.semelsavunma.com", block)


class PasserelleEquipePrioritaire(unittest.TestCase):
    """La passerelle d'équipe avec double authentification reste prioritaire."""

    def test_politique_authelia_exige_deux_facteurs(self):
        prepare = load_prepare()
        document = (
            "access_control:\n"
            "  default_policy: deny\n"
            "  rules:\n"
            "    - domain: webmail.semelsavunma.com.tr\n"
            "      subject: ['group:semel-webmail']\n"
            "      policy: two_factor\n"
            "server:\n"
            "  address: 'unix:///run/semel-webmail-team/auth.sock'\n"
            "totp:\n"
            "  disable: false\n"
            "session:\n"
            "  cookies:\n"
            "    - name: semel_webmail_gate\n"
            "      domain: webmail.semelsavunma.com.tr\n"
            "      authelia_url: 'https://auth.webmail.semelsavunma.com.tr'\n"
        ).encode()
        prepare.policy_ok(document)

    def test_politique_sans_deux_facteurs_refusee(self):
        prepare = load_prepare()
        document = (
            "access_control:\n"
            "  default_policy: deny\n"
            "  rules:\n"
            "    - domain: webmail.semelsavunma.com.tr\n"
            "      subject: ['group:semel-webmail']\n"
            "      policy: one_factor\n"
            "server:\n"
            "  address: 'unix:///run/semel-webmail-team/auth.sock'\n"
            "totp:\n"
            "  disable: false\n"
            "session:\n"
            "  cookies:\n"
            "    - name: semel_webmail_gate\n"
            "      domain: webmail.semelsavunma.com.tr\n"
            "      authelia_url: 'https://auth.webmail.semelsavunma.com.tr'\n"
        ).encode()
        with self.assertRaises(ValueError):
            prepare.policy_ok(document)

    def test_la_route_approuvee_remplace_le_renvoi_de_secours(self):
        prepare = load_prepare()
        base = caddyfile_text().encode()
        source = (
            f"{prepare.AUTH} {{\n  header X-Frame-Options \"DENY\"\n}}\n\n"
            f"{prepare.NAME} {{\n  header X-Frame-Options \"DENY\"\n}}\n"
        ).encode()
        original = prepare.SOURCE_SHA
        prepare.SOURCE_SHA = __import__("hashlib").sha256(source).hexdigest()
        try:
            out = prepare.assemble(base, source, prepare.TOKEN)
        finally:
            prepare.SOURCE_SHA = original
        self.assertNotIn(prepare.FALLBACK, out)
        self.assertIn(prepare.START, out)
        self.assertEqual(out.count(prepare.START), 1)
        # Le snippet de renvoi de secours reste défini, mais n'est plus servi.
        self.assertIn(b"(semel_mail_entry) {", out)

    def test_un_conflit_de_route_bloque_l_assemblage(self):
        prepare = load_prepare()
        base = caddyfile_text().encode()
        source = (
            f"{prepare.AUTH} {{\n  header X-Frame-Options \"DENY\"\n}}\n\n"
            f"{prepare.NAME} {{\n  header X-Frame-Options \"DENY\"\n}}\n"
        ).encode()
        original = prepare.SOURCE_SHA
        prepare.SOURCE_SHA = __import__("hashlib").sha256(source).hexdigest()
        try:
            with self.assertRaises(ValueError):
                prepare.assemble(base + base, source, prepare.TOKEN)
        finally:
            prepare.SOURCE_SHA = original


class PageDeConnexionNEstPasUnePreuve(unittest.TestCase):
    """Sépare explicitement la page de connexion de la preuve IMAP et SMTP."""

    def test_la_redirection_n_etablit_ni_imap_ni_smtp(self):
        caddy = FakeCaddy(mail_entry_block(caddyfile_text()))
        status, target = caddy.request("GET", "/")
        self.assertEqual(status, 302)
        self.assertEqual(target, ROUNDCUBE)
        # Aucune trace d'IMAP/SMTP dans la cible : le renvoi n'est pas une
        # preuve de rattachement des boîtes.
        for marqueur in ("imap", "smtp", "dovecot", "993", "465", "587"):
            self.assertNotIn(marqueur, target.lower())

    def test_les_preuves_manquantes_sont_nommees(self):
        self.assertGreaterEqual(len(MANQUANTS), 4)
        texte = " ".join(MANQUANTS).lower()
        self.assertIn("imap", texte)
        self.assertIn("smtp", texte)
        self.assertIn("double authentification", texte)

    def test_le_document_de_recette_ne_promet_pas_imap_ou_smtp(self):
        doc = (ROOT / "docs" / "recette-eh.md").read_text(encoding="utf-8")
        self.assertIn("page de connexion", doc.lower())
        self.assertIn("imap", doc.lower())
        self.assertIn("smtp", doc.lower())
        self.assertIn("prérequis", doc.lower())


if __name__ == "__main__":
    unittest.main(verbosity=2)
