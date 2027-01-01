"""Test isolé DV #77 : courrier restauré, pièces jointes et boîtes séparées.

Données fictives uniquement (domaine .test), dans un dossier temporaire privé.
Aucune boîte réelle n'est ouverte, aucune connexion réseau, aucun envoi, aucun
secret. Bibliothèque standard et lecteur réel scripts/mail_bridge.py seulement.

Scénario : deux boîtes fictives (info, contact) avec le même nom de fichier
Maildir, une pièce jointe UTF-8, un courrier sans pièce et un message abîmé.
Contrôles : compteurs, empreintes SHA-256 des pièces fictives, isolation des
deux boîtes, seconde lecture stable, restauration partielle signalée et aucun
écrasement d'un message déjà présent.
"""
import base64
import hashlib
import os
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_mail_restore_ar as ar  # noqa: E402
from mail_test_support import mail, windows_fixture_flags  # noqa: E402

SHARED_NAME = "1700000300.partage"
INFO_UTF8 = "info/new/" + SHARED_NAME
INFO_DAMAGED = "info/new/1700000301.abime"
CONTACT_PLAIN = "contact/new/" + SHARED_NAME


def make_private(directory):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    os.chmod(directory, 0o700)
    return directory


class MailRestoreDvTests(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory()
        self.addCleanup(self._temp.cleanup)
        self.private = make_private(Path(self._temp.name))
        self.mail = make_private(self.private / "vmail")
        self.state = make_private(self.private / "state")
        self.logs = self.private / "logs"
        self.logs.mkdir()

        for name in ("info", "contact"):
            for sub in ("new", "cur", "tmp"):
                make_private(self.mail / name / sub)
        self._write(INFO_UTF8, ar.UTF8_ATTACHMENT_FILE)
        self._write(INFO_DAMAGED, ar.DAMAGED_FILE)
        self._write(CONTACT_PLAIN, ar.NO_ATTACHMENT_FILE)
        self._write("info/dovecot.index", b"\x00" * 16)
        self._write("contact/dovecot.index", b"\x00" * 16)

        self.backup = self.private / "courrier-dv.tar"
        self.restore_root = self.private / "restauration"
        windows_fixture_flags(self, mail, self.private)

    def _write(self, relative, content):
        path = self.mail / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content.encode("utf-8") if isinstance(content, str) else content)
        return path

    def archive(self, target=None):
        target = Path(target or self.backup)
        with tarfile.open(target, "w") as bundle:
            bundle.add(self.mail, arcname="vmail")
        return target

    def reader(self, root, state, logs):
        root, state, logs = Path(root), Path(state), Path(logs)
        make_private(state)
        logs.mkdir(parents=True, exist_ok=True)
        patcher = patch.multiple(mail, MAIL=root, STATE=state, LOGS=[logs / "mail.log"])
        patcher.start()
        self.addCleanup(patcher.stop)
        db = mail.database()
        self.addCleanup(db.close)
        return db

    def listing(self, db, account):
        return mail.handle(db, {"action": "list", "account": account, "folder": "inbox"})["data"]

    def read(self, db, account, row):
        return mail.handle(db, {"action": "read", "account": account, "folder": "inbox", "id": row["id"]})

    def read_all(self, db, account):
        return [self.read(db, account, row) for row in self.listing(db, account)]

    # -- 1. Compteurs, empreintes, messages abîmés ---------------------------
    def test_compteurs_et_empreintes_de_pieces_fictives_apres_restauration(self):
        before = ar.snapshot(self.mail)
        archive = self.archive()
        manifest = ar.tar_manifest(archive)
        self.assertEqual(set(manifest), {"vmail/" + key for key in before})

        report = ar.restore_report(archive, self.restore_root, manifest)
        self.assertEqual(report["status"], "complete", report["status"])
        self.assertTrue(report["complete"])
        self.assertTrue(report["written"])
        expected_counts = {"info": 2, "contact": 1}
        restored = report["root"]
        self.assertEqual(ar.maildir_counts(restored), expected_counts)
        self.assertEqual(report["counts"], expected_counts)
        self.assertEqual(report["files"], len(before))
        self.assertEqual(ar.snapshot(restored), before)

        db = self.reader(restored, self.restore_root / "etat", self.logs)
        info = self.listing(db, "info")
        contact = self.listing(db, "contact")
        self.assertEqual(len(info), 2)
        self.assertEqual(len(contact), 1)

        utf8 = next(row for row in info if row["subject"] == "Devis fictif UTF-8")
        read_utf8 = self.read(db, "info", utf8)
        self.assertEqual(read_utf8["text"], ar.UTF8_BODY)
        self.assertEqual(len(read_utf8["attachments"]), 1)
        expected_digest = hashlib.sha256(ar.UTF8_ATTACHMENT_BYTES).hexdigest()
        attachment = read_utf8["attachments"][0]
        self.assertEqual((attachment["name"], attachment["mime"], attachment["size"]),
                         ("relev.txt", "text/plain", len(ar.UTF8_ATTACHMENT_BYTES)))
        self.assertEqual(attachment["size"], 24)
        self.assertEqual(attachment["sha256"], expected_digest)
        payload = mail.handle(db, {"action": "downloadAttachment", "account": "info",
                                   "folder": "inbox", "id": utf8["id"], "index": 0})
        self.assertEqual(base64.b64decode(payload["base64"]), ar.UTF8_ATTACHMENT_BYTES)
        self.assertEqual(hashlib.sha256(base64.b64decode(payload["base64"])).hexdigest(),
                         expected_digest)

        plain = self.read(db, "contact", contact[0])
        self.assertEqual(plain["subject"], "Courrier fictif sans pièce")
        self.assertEqual(plain["attachments"], [])
        self.assertFalse(plain["attachments_limited"])
        self.assertEqual(plain["text"].strip(), "Réponse fictive sans pièce jointe.")

        damaged_row = next(row for row in info if row["subject"] == "Pièce jointe fictive abîmée")
        damaged = self.read(db, "info", damaged_row)
        self.assertEqual(damaged["attachments"], [])
        self.assertTrue(damaged["attachments_limited"])
        self.assertIn("Corps fictif lisible", damaged["text"])
        flagged = [row for row in [*self.read_all(db, "info"), plain] if row.get("attachments_limited")]
        self.assertEqual(len(flagged), 1)
        # Le contenu est partiel pour un message abîmé, même si les octets restaurés sont exacts.
        usable = {**report, "status": "partial" if flagged else "complete",
                  "complete": not flagged, "damaged_messages": len(flagged)}
        self.assertEqual(usable["status"], "partial")
        self.assertFalse(usable["complete"])
        self.assertEqual(usable["damaged_messages"], 1)
        self.assertEqual(usable["counts"], expected_counts)

    # -- 2. Deux boîtes isolées et même nom de fichier -----------------------
    def test_deux_boites_isolees_meme_nom_de_fichier_sans_melange(self):
        archive = self.archive()
        restored = ar.extract_verified(archive, self.restore_root, ar.tar_manifest(archive))
        self.assertEqual(ar.maildir_counts(restored), {"info": 2, "contact": 1})
        info_path = restored / INFO_UTF8
        contact_path = restored / CONTACT_PLAIN
        self.assertTrue(info_path.is_file())
        self.assertTrue(contact_path.is_file())
        self.assertEqual(info_path.name, contact_path.name)
        self.assertEqual(ar.sha256(info_path), ar.sha256(self.mail / INFO_UTF8))
        self.assertEqual(ar.sha256(contact_path), ar.sha256(self.mail / CONTACT_PLAIN))
        self.assertNotEqual(ar.sha256(info_path), ar.sha256(contact_path))

        db = self.reader(restored, self.restore_root / "etat", self.logs)
        info = self.read_all(db, "info")
        contact = self.read_all(db, "contact")
        self.assertEqual({row["subject"] for row in info},
                         {"Devis fictif UTF-8", "Pièce jointe fictive abîmée"})
        self.assertEqual({row["subject"] for row in contact}, {"Courrier fictif sans pièce"})
        self.assertTrue({row["id"] for row in info}.isdisjoint({row["id"] for row in contact}))
        self.assertEqual(len({row["id"] for row in info}), len(info))
        info_row = next(row for row in self.listing(db, "info") if row["subject"] == "Devis fictif UTF-8")
        contact_row = self.listing(db, "contact")[0]
        with self.assertRaises(StopIteration):
            mail.handle(db, {"action": "read", "account": "contact", "folder": "inbox", "id": info_row["id"]})
        with self.assertRaises(StopIteration):
            mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": contact_row["id"]})
        self.assertNotIn("Courrier fictif sans pièce", {row["subject"] for row in info})
        self.assertNotIn("Devis fictif UTF-8", {row["subject"] for row in contact})

    # -- 3. Seconde lecture après restauration -------------------------------
    def test_seconde_lecture_apres_restauration_stable_sans_modifier_les_fichiers(self):
        archive = self.archive()
        restored = ar.extract_verified(archive, self.restore_root, ar.tar_manifest(archive))
        before = ar.snapshot(restored)
        db = self.reader(restored, self.restore_root / "etat", self.logs)
        first_info = self.read_all(db, "info")
        first_contact = self.read_all(db, "contact")
        second_info = self.read_all(db, "info")
        second_contact = self.read_all(db, "contact")
        self.assertEqual(first_info, second_info)
        self.assertEqual(first_contact, second_contact)
        again = self.reader(restored, self.restore_root / "etat2", self.logs)
        self.assertEqual(self.read_all(again, "info"), first_info)
        self.assertEqual(self.read_all(again, "contact"), first_contact)
        self.assertEqual(ar.snapshot(restored), before)
        self.assertTrue((restored / INFO_UTF8).is_file())
        self.assertTrue((restored / CONTACT_PLAIN).is_file())

    # -- 4. Restauration partielle et aucun écrasement -----------------------
    def test_restauration_partielle_signalee_et_aucun_ecrasement(self):
        archive = self.archive()
        manifest = ar.tar_manifest(archive)

        expected = dict(manifest)
        expected["vmail/contact/new/1700000999.attendue"] = "0" * 64
        partial = ar.restore_report(archive, self.restore_root / "partiel", expected)
        self.assertEqual(partial["status"], "partial")
        self.assertFalse(partial["complete"])
        self.assertFalse(partial["written"])
        self.assertIn("vmail/contact/new/1700000999.attendue", partial["missing"])
        self.assertFalse((self.restore_root / "partiel").exists())

        restored = ar.extract_verified(archive, self.restore_root, manifest)
        delivered = restored / "contact/new/1700000400.nouveau"
        delivered.write_text(ar.NO_ATTACHMENT_FILE, encoding="utf-8")
        before = ar.snapshot(restored)
        with self.assertRaises(FileExistsError):
            ar.extract_verified(archive, restored, manifest)
        self.assertEqual(ar.snapshot(restored), before)
        self.assertTrue(delivered.is_file())
        with self.assertRaises(FileExistsError):
            ar.restore_report(archive, restored, manifest)
        self.assertEqual(ar.snapshot(restored), before)
        empty = make_private(self.private / "deja-cree")
        with self.assertRaises(FileExistsError):
            ar.extract_verified(archive, empty, manifest)
        self.assertEqual(list(empty.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
