"""Recette 180/83/191 — aller-retour fictif entre deux boîtes autorisées.

Le pont réel (`scripts/mail_bridge.py`) sert les deux boîtes fictives du
domaine de test. Le relais SMTP est un double : aucun socket, aucun courriel
réel, aucun identifiant, aucune donnée de production. On vérifie l'expéditeur,
le destinataire, le fil, la pièce jointe et le HTML reçu d'un message.
"""

import base64
import tempfile
import unittest
import uuid
from email import policy
from email.parser import BytesParser
from pathlib import Path
from unittest.mock import patch

from mail_test_support import mail, windows_fixture_flags

EXPEDITEUR = "info"
DESTINATAIRE = "contact"
ADRESSE = {compte: compte + mail.DOMAIN for compte in (EXPEDITEUR, DESTINATAIRE)}
FIL = "<fil-aller-retour@example.test>"
NOM_PIECE = "agenda-fictif.pdf"
PIECE = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF"


class RoundTripFictifTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        windows_fixture_flags(self, mail, self.root)
        for key, value in {"MAIL": self.root, "STATE": self.root, "LOGS": [self.root / "mail.log"]}.items():
            p = patch.object(mail, key, value)
            p.start()
            self.addCleanup(p.stop)
        for name in mail.ACCOUNTS:
            (self.root / name / "new").mkdir(parents=True)
        self.db = mail.database()
        self.addCleanup(self._close)

        self.relay_patch = patch("mail_bridge.Relay")
        self.relay_patch.start()
        self.addCleanup(self.relay_patch.stop)
        self.session = mail.Relay.return_value.__enter__.return_value
        self.session.connect.return_value = (220, b"Ready")
        self.session.queue = "FICTIF"

    def _close(self):
        try:
            self.db.close()
        except Exception:
            pass

    def call(self, action="list", folder="inbox", account=EXPEDITEUR, **kwargs):
        return mail.handle(self.db, dict(action=action, account=account, folder=folder, **kwargs))

    def _dernier_envoi(self):
        appel = self.session.send_message.call_args
        self.assertIsNotNone(appel, "aucun message remis au relais simulé")
        fil = appel.args[0].as_bytes(policy=policy.SMTP)
        entetes = BytesParser(policy=policy.default).parsebytes(fil)
        froms = [(a.display_name, a.addr_spec) for a in entetes["From"].addresses]
        return {"fil": fil, "entetes": entetes, "from": froms, "enveloppe": appel.kwargs}

    def test_aller_retour_entre_deux_boites_autorisees(self):
        # 1. Envoi depuis la boîte `info` vers la boîte autorisée `contact`.
        envoi = dict(to=ADRESSE[DESTINATAIRE], subject="Aller-retour fictif",
                     body="Bonjour,\n\nMessage de test entre deux boîtes fictives.",
                     nonce=str(uuid.uuid4()), messageId=FIL,
                     attachments=[{"name": NOM_PIECE,
                                   "base64": base64.b64encode(PIECE).decode("ascii")}])
        self.assertEqual(self.call("send", account=EXPEDITEUR, **envoi), {"id": envoi["nonce"]})
        sortant = self._dernier_envoi()
        self.assertEqual(sortant["from"], [("SEMEL Savunma", ADRESSE[EXPEDITEUR])])
        self.assertEqual(sortant["enveloppe"],
                         {"from_addr": ADRESSE[EXPEDITEUR], "to_addrs": [ADRESSE[DESTINATAIRE]]})
        self.assertIn(b"In-Reply-To: " + FIL.encode(), sortant["fil"])
        self.assertIn(NOM_PIECE.encode(), sortant["fil"])

        # 2. Le destinataire autorisé reçoit le message dans sa propre boîte.
        (self.root / DESTINATAIRE / "new" / "recu.eml").write_bytes(sortant["fil"])
        boite = next(r for r in self.call("list", account=DESTINATAIRE)["data"]
                     if r["subject"] == "Aller-retour fictif")
        self.assertEqual(boite["from"], "SEMEL Savunma <" + ADRESSE[EXPEDITEUR] + ">")
        self.assertEqual(boite["to"], [ADRESSE[DESTINATAIRE]])
        lu = self.call("read", account=DESTINATAIRE, id=boite["id"])
        # Le fil : le pont conserve son propre Message-ID (nonce + domaine),
        # et l'In-Reply-To reçu pointe sur le fil d'origine.
        self.assertEqual(lu["message_id"], "<" + envoi["nonce"] + mail.DOMAIN + ">")
        self.assertEqual(lu["reply_to"], [])
        self.assertEqual([m["name"] for m in lu["attachments"]], [NOM_PIECE])
        self.assertEqual(lu["attachments"][0]["size"], len(PIECE))
        telechargee = self.call("downloadAttachment", account=DESTINATAIRE, id=boite["id"], index=0)
        self.assertEqual(base64.b64decode(telechargee["base64"]), PIECE)
        self.assertEqual(telechargee["mime"], "application/pdf")

        # 3. Aucune autre boîte ne voit ce fil : un seul exemplaire par dossier.
        self.assertEqual(self.call("list", account=EXPEDITEUR)["data"], [])
        self.assertEqual(len(self.call("list", account=DESTINATAIRE)["data"]), 1)

        # 4. Réponse du destinataire dans le même fil, sans pièce.
        self.session.send_message.reset_mock()
        reponse = dict(to=ADRESSE[EXPEDITEUR], subject="Re: Aller-retour fictif",
                       body="Réponse fictive.", nonce=str(uuid.uuid4()), messageId=FIL)
        self.call("send", account=DESTINATAIRE, **reponse)
        retour = self._dernier_envoi()
        self.assertEqual(retour["from"], [("SEMEL Savunma", ADRESSE[DESTINATAIRE])])
        self.assertEqual(retour["enveloppe"],
                         {"from_addr": ADRESSE[DESTINATAIRE], "to_addrs": [ADRESSE[EXPEDITEUR]]})
        self.assertIn(b"In-Reply-To: " + FIL.encode(), retour["fil"])
        self.assertNotIn(NOM_PIECE.encode(), retour["fil"])
        envoyes = self.call("list", folder="sent", account=DESTINATAIRE)["data"]
        self.assertEqual([r["to"] for r in envoyes], [[ADRESSE[EXPEDITEUR]]])
        self.assertEqual(self.call("list", folder="sent", account=EXPEDITEUR)["data"][0]["to"],
                         [ADRESSE[DESTINATAIRE]])

    def test_html_recu_n_est_jamais_rendu_et_texte_prioritaire(self):
        # Un message reçu avec HTML actif : le pont livre le HTML à part, et le
        # serveur (`plainBody`) le réduit à du texte avant tout affichage.
        recu = ("From: Client Fictif <client-fictif@example.test>\r\n"
                "To: info@semelsavunma.com.tr\r\n"
                "Subject: Page HTML\r\n"
                "Message-ID: <html-fictif@example.test>\r\n"
                "MIME-Version: 1.0\r\n"
                "Content-Type: text/html; charset=utf-8\r\n\r\n"
                "<html><body><script>bad()</script><p>Bonjour &amp; merci</p>"
                "<img src=x onerror=alert(1)></body></html>\r\n")
        (self.root / EXPEDITEUR / "new" / "html.eml").write_bytes(recu.encode())
        boite = next(r for r in self.call("list", account=EXPEDITEUR)["data"]
                     if r["subject"] == "Page HTML")
        lu = self.call("read", account=EXPEDITEUR, id=boite["id"])
        self.assertNotIn("text", lu, "un message HTML seul n'a pas de texte brut")
        self.assertIn("html", lu)
        self.assertIn("<script>bad()</script>", lu["html"])
        # Le HTML est bien un champ séparé : l'interface ne l'insère jamais.
        source = (Path(__file__).resolve().parent.parent
                  / "client/src/pages/admin/AdminMailbox.tsx").read_text(encoding="utf-8")
        self.assertNotIn("dangerouslySetInnerHTML", source)

    def test_newsletter_et_invitations_aux_avis_restent_dans_communication(self):
        # Les deux panneaux sont dans l'onglet channels de Communication.
        # Contrôle par lecture du code source (aucune donnée réelle).
        racine = Path(__file__).resolve().parent.parent
        nav = (racine / "client/src/pages/admin/CommunicationWorkspaceNav.tsx").read_text(encoding="utf-8")
        self.assertIn('"/admin/communication?tab=channels"', nav)
        messages = (racine / "client/src/pages/admin/AdminMessages.tsx").read_text(encoding="utf-8")
        for panneau in ('"reviews"', '"transfers"', '"newsletter"'):
            self.assertIn(panneau, messages)
        # Le lien profond de la newsletter et des avis pointe vers channels.
        boite = (racine / "client/src/pages/admin/AdminMailbox.tsx").read_text(encoding="utf-8")
        self.assertIn('panel=newsletter', boite)
        self.assertIn('panel=reviews', boite)


if __name__ == "__main__":
    unittest.main()
