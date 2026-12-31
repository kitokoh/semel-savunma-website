"""Recette 83, lot K — bascule d'identité d'une boîte fictive à une autre.

Un seul pont simulé (`scripts/mail_bridge.py`, relais SMTP remplacé par un
mock) : aucun socket ouvert, aucun courriel réel, aucun compte réel, aucun
identifiant, aucune donnée de production. Deux boîtes fictives seulement,
`contact` puis `info`, sur le domaine de test du pont (`semelsavunma.com.tr`),
qui n'est jamais contacté.

Le cas rejoue une bascule Mesmak → Semel : un même client fictif écrit à la
boîte qui portait l'ancienne identité, puis la boîte de Semel répond,
transfère et joint une pièce. On vérifie qu'après fermeture puis réouverture de
la base du pont (reconnexion) chaque identité est restée la sienne : en-têtes
`From`, enveloppe SMTP, réponse, transfert, dossier Envoyés et pièces jointes.
Le pont n'écrit aucun `Reply-To` : l'identité est portée par `From` et par
l'enveloppe, ce que le test constate explicitement.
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

# Identité fictive de l'ancienne boîte (Mesmak) et de la nouvelle (Semel).
ANCIENNE = "contact"
NOUVELLE = "info"
ADRESSE = {compte: compte + mail.DOMAIN for compte in (ANCIENNE, NOUVELLE)}
CLIENT = "client-fictif@example.test"
TIERS = "tiers-fictif@example.test"
FIL = "<fil-fictif@example.test>"

# Pièce jointe fictive minimale, valide pour `allowed_attachment` (PDF sans
# élément actif), jamais envoyée : le relais est un mock.
PIECE = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF"
NOM_PIECE = "fiche-fictive.pdf"


class IdentitySwitchTests(unittest.TestCase):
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

        # Relais simulé : aucun socket, aucune sortie réseau.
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

    def call(self, action="list", folder="inbox", account=NOUVELLE, **kwargs):
        return mail.handle(self.db, dict(action=action, account=account, folder=folder, **kwargs))

    def _liste(self, account, folder):
        return self.call("list", account=account, folder=folder)["data"]

    def _dernier_envoi(self):
        """Dernier message remis au relais simulé : en-tête From et enveloppe."""
        appel = self.session.send_message.call_args
        self.assertIsNotNone(appel, "aucun message remis au relais simulé")
        fil = appel.args[0].as_bytes(policy=policy.SMTP)
        entetes = BytesParser(policy=policy.default).parsebytes(fil)
        froms = [(a.display_name, a.addr_spec) for a in entetes["From"].addresses]
        return {"fil": fil, "entetes": entetes, "from": froms, "enveloppe": appel.kwargs}

    def test_bascule_identite_garde_expediteur_enveloppe_reponse_transfert_envoyes_pieces_apres_reconnexion(self):
        # 1. Le client fictif écrit à l'ancienne boîte (Mesmak = contact).
        recu = ("From: Client Fictif <client-fictif@example.test>\r\n"
                "To: contact@semelsavunma.com.tr\r\n"
                "Subject: Demande de devis\r\n"
                "Message-ID: <fil-fictif@example.test>\r\n"
                "Reply-To: contact@semelsavunma.com.tr\r\n\r\nBonjour.\r\n")
        (self.root / ANCIENNE / "new" / "fil.eml").write_bytes(recu.encode())
        boite = next(r for r in self._liste(ANCIENNE, "inbox") if r["subject"] == "Demande de devis")
        lu = self.call("read", account=ANCIENNE, folder="inbox", id=boite["id"])
        self.assertEqual(lu["from"], "Client Fictif <client-fictif@example.test>")
        self.assertEqual(lu["reply_to"], [ADRESSE[ANCIENNE]])
        self.assertEqual(lu["message_id"], FIL)

        # 2. Réponse depuis l'ancienne identité (Mesmak) : From et enveloppe = contact.
        self.session.send_message.reset_mock()
        self.call("send", account=ANCIENNE, to=CLIENT, subject="Re: Demande de devis",
                  body="Réponse de l'ancienne boîte.", nonce=str(uuid.uuid4()), messageId=FIL)
        ancien = self._dernier_envoi()
        self.assertEqual(ancien["from"], [("SEMEL Savunma", ADRESSE[ANCIENNE])])
        self.assertEqual(ancien["enveloppe"], {"from_addr": ADRESSE[ANCIENNE], "to_addrs": [CLIENT]})
        self.assertIn(b"In-Reply-To: " + FIL.encode(), ancien["fil"])
        self.assertIsNone(ancien["entetes"]["Reply-To"], "le pont n'écrit aucun Reply-To")

        # 3. Bascule : la même demande est traitée par la nouvelle boîte (Semel = info).
        self.session.send_message.reset_mock()
        self.call("send", account=NOUVELLE, to=CLIENT, subject="Re: Demande de devis",
                  body="Réponse de la nouvelle boîte.", nonce=str(uuid.uuid4()), messageId=FIL)
        nouveau = self._dernier_envoi()
        self.assertEqual(nouveau["from"], [("SEMEL Savunma", ADRESSE[NOUVELLE])])
        self.assertEqual(nouveau["enveloppe"], {"from_addr": ADRESSE[NOUVELLE], "to_addrs": [CLIENT]})
        self.assertNotEqual(nouveau["from"], ancien["from"])
        self.assertIn(b"In-Reply-To: " + FIL.encode(), nouveau["fil"])
        self.assertIsNone(nouveau["entetes"]["Reply-To"])

        # 4. Transfert vers un tiers fictif depuis la nouvelle boîte, pièce jointe fictive.
        self.session.send_message.reset_mock()
        self.call("send", account=NOUVELLE, to=TIERS, subject="Tr: Demande de devis",
                  body="Transfert pour information.", nonce=str(uuid.uuid4()), messageId=FIL,
                  attachments=[{"name": NOM_PIECE,
                                "base64": base64.b64encode(PIECE).decode("ascii")}])
        transfert = self._dernier_envoi()
        self.assertEqual(transfert["from"], [("SEMEL Savunma", ADRESSE[NOUVELLE])])
        self.assertEqual(transfert["enveloppe"], {"from_addr": ADRESSE[NOUVELLE], "to_addrs": [TIERS]})
        self.assertIn(b"In-Reply-To: " + FIL.encode(), transfert["fil"])
        self.assertIn(NOM_PIECE.encode(), transfert["fil"])
        self.assertIn(b"Content-Type: application/pdf", transfert["fil"])
        # La pièce part dans le message portant l'identité Semel, jamais avec contact.
        self.assertNotIn(NOM_PIECE.encode(), ancien["fil"])

        # 5. Reconnexion : on ferme la base du pont et on la rouvre (nouvelle session).
        self.db.close()
        self.db = mail.database()

        # Envoyés : chaque boîte ne voit que ses lignes, toutes avec son adresse.
        envoyes = {compte: self._liste(compte, "sent") for compte in (ANCIENNE, NOUVELLE)}
        self.assertEqual([r["from"] for r in envoyes[ANCIENNE]], [ADRESSE[ANCIENNE]])
        self.assertEqual([r["to"] for r in envoyes[ANCIENNE]], [[CLIENT]])
        self.assertEqual([r["from"] for r in envoyes[NOUVELLE]], [ADRESSE[NOUVELLE]] * 2)
        self.assertEqual({r["to"][0] for r in envoyes[NOUVELLE]}, {CLIENT, TIERS})
        self.assertFalse({r["id"] for r in envoyes[ANCIENNE]} & {r["id"] for r in envoyes[NOUVELLE]})

        # Pièce jointe : retrouvée après reconnexion, dans la seule boîte qui l'a envoyée.
        ligne_piece = next(r for r in envoyes[NOUVELLE] if r["to"] == [TIERS])
        detail = self.call("read", account=NOUVELLE, folder="sent", id=ligne_piece["id"])
        self.assertEqual(detail["message_id"], "<" + ligne_piece["id"] + mail.DOMAIN + ">")
        self.assertEqual([m["name"] for m in detail["attachments"]], [NOM_PIECE])
        self.assertEqual(detail["attachments"][0]["size"], len(PIECE))
        telechargee = self.call("downloadAttachment", account=NOUVELLE, folder="sent",
                                id=ligne_piece["id"], index=0)
        self.assertEqual(base64.b64decode(telechargee["base64"]), PIECE)
        self.assertEqual(telechargee["mime"], "application/pdf")
        # Aucune pièce dans les Envoyés de l'autre boîte, aucun accès par son compte.
        for ligne in envoyes[ANCIENNE]:
            with self.assertRaises(FileNotFoundError):
                self.call("downloadAttachment", account=ANCIENNE, folder="sent",
                          id=ligne["id"], index=0)
        with self.assertRaises(FileNotFoundError):
            self.call("downloadAttachment", account=ANCIENNE, folder="sent",
                      id=ligne_piece["id"], index=0)

        # Le message reçu reste dans la seule boîte qui l'a reçu.
        self.assertEqual([r["subject"] for r in self._liste(ANCIENNE, "inbox")], ["Demande de devis"])
        self.assertEqual(self._liste(NOUVELLE, "inbox"), [])

    def test_chaque_boite_voit_son_fil_une_seule_fois_et_une_erreur_reste_visible(self):
        """Un seul fil par dossier ; un échec ou un refus SMTP ne laisse rien dans Envoyés."""
        # 1. Le fil fictif entre dans la boîte qui l'a reçu.
        recu = ("From: Client Fictif <client-fictif@example.test>\r\n"
                "To: contact@semelsavunma.com.tr\r\n"
                "Subject: Demande de devis\r\n"
                "Message-ID: <fil-fictif@example.test>\r\n\r\nBonjour.\r\n")
        (self.root / ANCIENNE / "new" / "fil.eml").write_bytes(recu.encode())
        boite = next(r for r in self._liste(ANCIENNE, "inbox") if r["subject"] == "Demande de devis")
        lu = self.call("read", account=ANCIENNE, folder="inbox", id=boite["id"])
        self.assertEqual(lu["message_id"], FIL)
        self.assertEqual(len(self._liste(ANCIENNE, "inbox")), 1)
        self.assertEqual(self._liste(NOUVELLE, "inbox"), [])

        # 2. Réponse et transfert depuis la même boîte, vers deux destinataires fictifs.
        self.session.send_message.reset_mock()
        self.call("send", account=ANCIENNE, to=CLIENT, subject="Re: Demande de devis",
                  body="Réponse de la boîte.", nonce=str(uuid.uuid4()), messageId=FIL)
        self.call("send", account=ANCIENNE, to=TIERS, subject="Tr: Demande de devis",
                  body="Transfert du fil.", nonce=str(uuid.uuid4()), messageId=FIL)
        envoyes = self._liste(ANCIENNE, "sent")
        self.assertEqual(len(envoyes), 2)
        self.assertEqual(sorted(r["to"][0] for r in envoyes), [CLIENT, TIERS])
        self.assertEqual(len({r["id"] for r in envoyes}), 2)
        # Aucun doublon dans le dossier.
        self.assertEqual(self._liste(ANCIENNE, "inbox"), [boite])

        # 3. Refus SMTP : le message n'est pas archivé dans Envoyés et le fil reste intact.
        self.session.send_message.side_effect = mail.smtplib.SMTPRecipientsRefused({})
        refus = dict(to="refuse-fictif@example.test", subject="Refus", body="Message refusé",
                     nonce=str(uuid.uuid4()))
        with self.assertRaises(mail.smtplib.SMTPRecipientsRefused):
            self.call("send", account=ANCIENNE, **refus)
        self.session.send_message.side_effect = None
        self.assertEqual(len(self._liste(ANCIENNE, "sent")), 2)
        self.assertEqual(len(self._liste(ANCIENNE, "inbox")), 1)

        # 4. Déconnexion au moment d'envoyer : la ligne reste en état inconnu,
        #    visible une seule fois, et le même nonce n'est pas renvoyé au relais.
        self.session.send_message.side_effect = mail.smtplib.SMTPServerDisconnected("fixture disconnect")
        inconnu = dict(to="inconnu-fictif@example.test", subject="Incertain", body="Message incertain",
                       nonce=str(uuid.uuid4()))
        with self.assertRaises(mail.smtplib.SMTPServerDisconnected):
            self.call("send", account=ANCIENNE, **inconnu)
        self.session.send_message.side_effect = None
        envoyes = self._liste(ANCIENNE, "sent")
        self.assertEqual(len(envoyes), 3)
        ligne = next(r for r in envoyes if r["id"] == inconnu["nonce"])
        self.assertEqual(ligne["last_event"], "unknown")
        with self.assertRaises(ValueError):
            self.call("send", account=ANCIENNE, **inconnu)
        self.assertEqual(len(self._liste(ANCIENNE, "sent")), 3)
        # L'autre boîte ne voit aucun de ces envois.
        self.assertEqual(self._liste(NOUVELLE, "sent"), [])


if __name__ == "__main__":
    unittest.main()
