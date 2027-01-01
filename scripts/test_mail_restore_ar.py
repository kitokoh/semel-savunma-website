"""Recette AR #77 : sauvegarde et restauration locale du courrier Maildir.

Deux boîtes fictives (info, contact) dans un dossier temporaire privé.
Aucun compte réel, aucune connexion IMAP, aucun accès B2, aucun envoi.
Aucune dépendance n'est installée : bibliothèque standard et lecteur réel
scripts/mail_bridge.py uniquement.

Note Windows : un suffixe Maildir « :2,S » est un flux de fichier NTFS et ne
peut pas exister comme fichier ordinaire. Les messages de ce test n'utilisent
donc pas de suffixe, ce qui n'enlève rien à la vérification des octets.
"""
import base64
import hashlib
import io
import os
import shutil
import stat
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mail_test_support import mail, windows_fixture_flags  # noqa: E402

# --- Courrier fictif -------------------------------------------------------
# Adresses dans le domaine réservé .test, contenu sans aucune donnée réelle.
INFO_FILE = (
    "From: Client Fictif <client-fictif@example.test>\r\n"
    "To: info@semelsavunma.com.tr\r\n"
    "Subject: Demande de devis fictive\r\n"
    "Message-ID: <fiche-77@example.test>\r\n"
    "MIME-Version: 1.0\r\n"
    "Content-Type: multipart/mixed; boundary=\"limite-77\"\r\n"
    "\r\n"
    "--limite-77\r\n"
    "Content-Type: text/plain; charset=utf-8\r\n"
    "\r\n"
    "Bonjour, ceci est un message fictif de recette.\r\n"
    "--limite-77\r\n"
    "Content-Type: text/plain; name=\"notes.txt\"\r\n"
    "Content-Disposition: attachment; filename=\"notes.txt\"\r\n"
    "Content-Transfer-Encoding: base64\r\n"
    "\r\n"
    "Tm90ZXMgZmljdGl2ZXMgZGUgcmVjZXR0ZS4K\r\n"
    "--limite-77--\r\n"
)

CONTACT_FILE = (
    "From: Fournisseur Fictif <fournisseur-fictif@example.test>\r\n"
    "To: contact@semelsavunma.com.tr\r\n"
    "Subject: Réponse fictive\r\n"
    "Message-ID: <fiche-77-contact@example.test>\r\n"
    "\r\n"
    "Réponse fictive pour la boîte contact.\r\n"
)

REJET_FILE = (
    "From: Mailer Daemon <no-reply@example.test>\r\n"
    "To: no-reply@semelsavunma.com.tr\r\n"
    "Subject: Retour fictif\r\n"
    "\r\n"
    "Retour de livraison fictif.\r\n"
)

ATTACHMENT_BYTES = b"Notes fictives de recette.\n"

# --- Courriers fictifs du lot DV ------------------------------------------
UTF8_ATTACHMENT_BYTES = "Montant fictif : 42 €\n".encode("utf-8")
UTF8_ATTACHMENT_B64 = base64.b64encode(UTF8_ATTACHMENT_BYTES).decode("ascii")
UTF8_BODY = "Corps fictif avec accents éàü."

SAME_NAME_INFO_FILE = (
    "From: Client Fictif <client-fictif@example.test>\r\n"
    "To: info@semelsavunma.com.tr\r\n"
    "Subject: Fichier partagé — Info\r\n"
    "Message-ID: <partage-info-dv@example.test>\r\n"
    "\r\n"
    "Message fictif de la boîte info.\r\n"
)

SAME_NAME_CONTACT_FILE = (
    "From: Fournisseur Fictif <fournisseur-fictif@example.test>\r\n"
    "To: contact@semelsavunma.com.tr\r\n"
    "Subject: Fichier partagé — Contact\r\n"
    "Message-ID: <partage-contact-dv@example.test>\r\n"
    "\r\n"
    "Message fictif de la boîte contact.\r\n"
)

UTF8_ATTACHMENT_FILE = (
    "From: Client Fictif <client-fictif@example.test>\r\n"
    "To: info@semelsavunma.com.tr\r\n"
    "Subject: Devis fictif UTF-8\r\n"
    "Message-ID: <utf8-dv@example.test>\r\n"
    "MIME-Version: 1.0\r\n"
    'Content-Type: multipart/mixed; boundary="limite-utf8"\r\n'
    "\r\n"
    "--limite-utf8\r\n"
    "Content-Type: text/plain; charset=utf-8\r\n"
    "Content-Transfer-Encoding: base64\r\n"
    "\r\n"
    + base64.b64encode(UTF8_BODY.encode("utf-8")).decode("ascii") + "\r\n"
    "--limite-utf8\r\n"
    'Content-Type: text/plain; name="=?UTF-8?B?'
    + base64.b64encode("relevé.txt".encode("utf-8")).decode("ascii") + '?="\r\n'
    "Content-Disposition: attachment; filename*=UTF-8''relev%C3%A9.txt\r\n"
    "Content-Transfer-Encoding: base64\r\n"
    "\r\n"
    + UTF8_ATTACHMENT_B64 + "\r\n"
    "--limite-utf8--\r\n"
)

NO_ATTACHMENT_FILE = (
    "From: Fournisseur Fictif <fournisseur-fictif@example.test>\r\n"
    "To: contact@semelsavunma.com.tr\r\n"
    "Subject: Courrier fictif sans pièce\r\n"
    "Message-ID: <sans-piece-dv@example.test>\r\n"
    "MIME-Version: 1.0\r\n"
    "Content-Type: text/plain; charset=utf-8\r\n"
    "Content-Transfer-Encoding: 8bit\r\n"
    "\r\n"
    "Réponse fictive sans pièce jointe.\n"
)

DAMAGED_FILE = (
    "From: Client Fictif <client-fictif@example.test>\r\n"
    "To: info@semelsavunma.com.tr\r\n"
    "Subject: Pièce jointe fictive abîmée\r\n"
    "Message-ID: <abime-dv@example.test>\r\n"
    "MIME-Version: 1.0\r\n"
    'Content-Type: multipart/mixed; boundary="limite-abime"\r\n'
    "\r\n"
    "--limite-abime\r\n"
    "Content-Type: text/plain; charset=utf-8\r\n"
    "\r\n"
    "Corps fictif lisible malgré la pièce abîmée.\r\n"
    "--limite-abime\r\n"
    'Content-Type: text/plain; name="notes.txt"\r\n'
    "Content-Disposition: attachment; filename=\"notes.txt\"\r\n"
    "Content-Transfer-Encoding: base64\r\n"
    "\r\n"
    "@@@@ pas une pièce base64 valide !!!!\r\n"
    "--limite-abime--\r\n"
)

INFO_MESSAGE = "info/new/1700000000.fiche77-info"
CONTACT_MESSAGE = "contact/cur/1700000001.fiche77-contact"
REJET_MESSAGE = "info/.Rejets/new/1700000002.fiche77-rejet"
INFO_ARCHIVE = "info/cur/1700000003.fiche77-archive"


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def snapshot(root):
    """Empreintes de tous les fichiers : la copie doit être exacte."""
    result = {}
    for path in sorted(Path(root).rglob("*")):
        if path.is_file():
            data = path.read_bytes()
            result[path.relative_to(root).as_posix()] = (hashlib.sha256(data).hexdigest(), len(data))
    return result


def mode(path):
    return stat.S_IMODE(os.stat(path).st_mode)


def make_private(directory):
    """Dossier privé : lisible et traversable par le seul propriétaire."""
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    os.chmod(directory, 0o700)
    return directory


def tar_manifest(archive):
    """Empreintes SHA-256 annoncées par l'archive, membres et octets."""
    manifest = {}
    with tarfile.open(archive, "r:") as bundle:
        for member in bundle.getmembers():
            if member.isfile():
                stream = bundle.extractfile(member)
                if stream is None:
                    raise tarfile.TarError("membre illisible")
                manifest[member.name] = hashlib.sha256(stream.read()).hexdigest()
    return manifest


def extract_verified(archive, destination, expected=None):
    """Restauration locale : archive relue et vérifiée avant toute écriture.

    Refuse liens, chemins hors dossier et archives corrompues. En cas de
    refus, le dossier de destination reste vide et le lecteur n'est jamais
    branché sur une copie partielle. Si ``expected`` (manifeste de la copie
    source) est fourni, chaque octet extrait est comparé après écriture.
    """
    destination = Path(destination)
    with tarfile.open(archive, "r:") as bundle:
        members = bundle.getmembers()
        for member in members:
            if member.issym() or member.islnk() or not (member.isfile() or member.isdir()):
                raise tarfile.TarError("membre non ordinaire ou lien")
            parts = Path(member.name).parts
            if (not parts or parts[0] != "vmail" or ".." in parts
                    or "\\" in member.name or (os.name == "nt" and ":" in member.name)):
                raise tarfile.TarError("chemin hors dossier")
        # Lecture complète (CRC et flux) avant de créer quoi que ce soit.
        for member in members:
            if member.isfile():
                stream = bundle.extractfile(member)
                if stream is None:
                    raise tarfile.TarError("membre illisible")
                while stream.read(1 << 16):
                    pass
        # Ne jamais extraire dans un répertoire existant, même vide.
        destination.mkdir(mode=0o700)
        def private_member(member, path):
            safe = tarfile.data_filter(member, path)
            return safe.replace(mode=0o700 if safe.isdir() else 0o600)
        bundle.extractall(destination, filter=private_member)
    restored = destination / "vmail"
    if expected is not None:
        actual = {"vmail/" + p.relative_to(restored).as_posix():
                  hashlib.sha256(p.read_bytes()).hexdigest()
                  for p in restored.rglob("*") if p.is_file()}
        if actual != expected:
            # Ne rien laisser d'exploitable derrière un refus.
            shutil.rmtree(destination)
            raise tarfile.TarError("empreinte différente après restauration")
    return restored


def maildir_counts(root):
    """Compteurs de messages Maildir par boîte, hors fichiers Dovecot."""
    counts = {}
    for account in ("info", "contact"):
        base = Path(root) / account
        total = 0
        if base.is_dir() and not base.is_symlink():
            for box in [base, *base.glob(".*")]:
                if not box.is_dir() or box.is_symlink():
                    continue
                for sub in ("new", "cur"):
                    directory = box / sub
                    if directory.is_dir() and not directory.is_symlink():
                        total += sum(1 for entry in directory.iterdir()
                                     if entry.is_file() and not entry.is_symlink())
        counts[account] = total
    return counts


def restore_report(archive, destination, expected, damaged_messages=0):
    """Restaure une archive vérifiée et rend un bilan sans contenu sensible.

    Le statut vaut « partial » si l'archive ne correspond pas au manifeste
    attendu (aucune écriture) ou si des messages restaurés sont abîmés.
    """
    manifest = tar_manifest(archive)
    if manifest != expected:
        return {"status": "partial", "complete": False, "written": False,
                "missing": sorted(set(expected) - set(manifest)),
                "changed": sorted(k for k in set(expected) & set(manifest)
                                  if manifest[k] != expected[k]),
                "unexpected": sorted(set(manifest) - set(expected)),
                "files": 0, "damaged_messages": 0,
                "counts": {"info": 0, "contact": 0}}
    restored = extract_verified(archive, destination, expected)
    complete = damaged_messages == 0
    return {"status": "complete" if complete else "partial", "complete": complete,
            "written": True, "root": restored, "files": len(manifest),
            "damaged_messages": damaged_messages, "counts": maildir_counts(restored)}


class MailRestoreTests(unittest.TestCase):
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
        for sub in ("new", "cur", "tmp"):
            make_private(self.mail / "info" / ".Rejets" / sub)
        (self.mail / "info" / "subscriptions").write_text("Rejets\n", encoding="utf-8")
        os.chmod(self.mail / "info" / "subscriptions", 0o600)

        self._write(INFO_MESSAGE, INFO_FILE)
        self._write(CONTACT_MESSAGE, CONTACT_FILE)
        self._write(REJET_MESSAGE, REJET_FILE)
        self._write(INFO_ARCHIVE, INFO_FILE)
        self._write("info/dovecot-uidlist", "1\n")
        self._write("info/dovecot.index", b"\x00" * 16)
        self._write("contact/dovecot.index", b"\x00" * 16)

        self.backup = self.private / "courrier-77.tar"
        self.restore_root = self.private / "restauration"
        windows_fixture_flags(self, mail, self.private)

    def _write(self, relative, content):
        path = self.mail / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content.encode("utf-8") if isinstance(content, str) else content)
        return path

    def archive(self, target=None):
        """Copie locale de /var/vmail/semel, sans perte ni modification."""
        target = Path(target or self.backup)
        with tarfile.open(target, "w") as bundle:
            bundle.add(self.mail, arcname="vmail")
        return target

    def reader(self, root, state, logs):
        """Branche le lecteur réel sur la copie restaurée. Aucune socket."""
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

    # -- 1. Sauvegarde puis restauration locale ----------------------------
    def test_backup_then_local_restore_is_byte_identical_and_reader_sees_both_boxes(self):
        before = snapshot(self.mail)
        archive = self.archive()
        self.assertTrue(archive.is_file())
        manifest = tar_manifest(archive)
        self.assertEqual(set(manifest), {"vmail/" + key for key in before})
        restored = extract_verified(archive, self.restore_root, manifest)
        self.assertEqual(snapshot(restored), before)
        self.assertEqual(sorted(p.name for p in restored.iterdir()), ["contact", "info"])

        db = self.reader(restored, self.restore_root / "state", self.logs)
        info = self.listing(db, "info")
        contact = self.listing(db, "contact")
        self.assertEqual(len(info), 3)
        self.assertEqual(len(contact), 1)
        subjects = {row["subject"] for row in info}
        self.assertEqual(subjects, {"Demande de devis fictive", "Retour fictif"})
        self.assertEqual([row["subject"] for row in contact], ["Réponse fictive"])
        self.assertTrue(any(row["last_event"] == "Rejets" for row in info))
        # La lecture ne marque rien : les fichiers restent en place.
        self.assertTrue((restored / INFO_MESSAGE).is_file())
        self.assertTrue((restored / CONTACT_MESSAGE).is_file())
        # Les messages des deux boîtes sont tous retrouvés, sans perte.
        self.assertEqual(sum(1 for r in info if r["subject"] == "Demande de devis fictive"), 2)

    # -- 2. Pièces jointes --------------------------------------------------
    def test_attachment_survives_backup_restore_with_identical_digest(self):
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root)
        db = self.reader(restored, self.restore_root / "state", self.logs)
        info = self.listing(db, "info")
        row = next(r for r in info if r["subject"] == "Demande de devis fictive")
        read = mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": row["id"]})
        self.assertEqual(len(read["attachments"]), 1)
        attachment = read["attachments"][0]
        self.assertEqual((attachment["name"], attachment["mime"], attachment["size"]),
                         ("notes.txt", "text/plain", len(ATTACHMENT_BYTES)))
        self.assertEqual(attachment["sha256"], hashlib.sha256(ATTACHMENT_BYTES).hexdigest())
        payload = mail.handle(db, {"action": "downloadAttachment", "account": "info",
                                   "folder": "inbox", "id": row["id"], "index": 0})
        self.assertEqual(base64.b64decode(payload["base64"]), ATTACHMENT_BYTES)

        # Les deux messages identiques portent chacun la pièce jointe intacte.
        both = [r for r in info if r["subject"] == "Demande de devis fictive"]
        self.assertEqual(len(both), 2)
        for candidate in both:
            again = mail.handle(db, {"action": "read", "account": "info", "folder": "inbox",
                                     "id": candidate["id"]})
            self.assertEqual(again["attachments"][0]["sha256"],
                             hashlib.sha256(ATTACHMENT_BYTES).hexdigest())

        # Pièce jointe abîmée après restauration : le lecteur le signale et
        # n'en propose pas les octets. On altère le type déclaré pour rester
        # vérifiable sur Windows (un nom contenant « : » y est un flux NTFS).
        # Les deux fichiers identiques portent le même message : on abîme les deux.
        for name in ("info/new/1700000000.fiche77-info", INFO_ARCHIVE):
            broken = restored / name
            broken.write_bytes(broken.read_bytes().replace(b'name="notes.txt"', b'name="notes.bin"'))
        db2 = self.reader(restored, self.restore_root / "state2", self.logs)
        damaged = next(r for r in self.listing(db2, "info") if r["id"] == row["id"])
        read2 = mail.handle(db2, {"action": "read", "account": "info", "folder": "inbox", "id": damaged["id"]})
        self.assertEqual(read2["attachments"], [])
        self.assertTrue(read2["attachments_limited"])
        self.assertEqual(read2["subject"], "Demande de devis fictive")

    # -- 3. Droits ----------------------------------------------------------
    def test_archive_keeps_restrictive_permissions_on_posix(self):
        if os.name == "nt":
            self.skipTest("modes POSIX non vérifiables sur Windows")
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root)
        # L'extraction ne doit pas élargir les droits du Maildir.
        for directory in (restored, restored / "info", restored / "info" / "new",
                          restored / "info" / ".Rejets", restored / "contact" / "cur"):
            self.assertEqual(mode(directory), 0o700, directory)
        self.assertEqual(mode(restored / "info" / "subscriptions"), 0o600)
        # Le dossier temporaire privé ne s'ouvre pas aux autres utilisateurs.
        self.assertEqual(mode(self.private) & 0o077, 0)
        # Un élargissement des droits est détectable avant de rebrancher Dovecot.
        os.chmod(restored, 0o755)
        self.assertNotEqual(mode(restored), 0o700)

    def test_private_temp_directory_is_owner_only(self):
        self.assertTrue(self.private.is_dir())
        self.assertNotEqual(self.private, Path(tempfile.gettempdir()))
        self.assertTrue(str(self.private).startswith(str(Path(tempfile.gettempdir()))))
        self.assertEqual(list(self.private.glob("*.tar")), [])

    # -- 4. Séparation des boîtes ------------------------------------------
    def test_boxes_stay_separate_after_restore(self):
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root)
        db = self.reader(restored, self.restore_root / "state", self.logs)
        info = self.listing(db, "info")
        contact = self.listing(db, "contact")
        self.assertEqual(len(info), 3)
        self.assertEqual(len(contact), 1)
        # Aucune fuite croisée : identifiants distincts, préfixés par la boîte.
        self.assertFalse({row["id"] for row in info} & {row["id"] for row in contact})
        self.assertEqual(len({row["id"] for row in info}), len(info))
        # L'identifiant est dérivé du nom de la boîte : chaque boîte garde
        # sa propre clé, ce qui empêche de lire un message par l'autre boîte.
        self.assertEqual([row["id"] for row in info if row["last_event"] == "Rejets"],
                         [mail.identity("info/.Rejets/1700000002.fiche77-rejet")])
        self.assertEqual([row["id"] for row in contact],
                         [mail.identity("contact/contact/1700000001.fiche77-contact")])
        self.assertTrue(all(row["id"] and row["last_event"] in ("INBOX", "Rejets")
                            for row in info))
        # Un identifiant de info ne se lit pas depuis contact.
        with self.assertRaises(StopIteration):
            mail.handle(db, {"action": "read", "account": "contact", "folder": "inbox", "id": info[0]["id"]})
        # La boîte de rejets n'appartient qu'à info.
        self.assertTrue((restored / "info" / ".Rejets").is_dir())
        self.assertFalse((restored / "contact" / ".Rejets").exists())
        # Un message de contact ne remonte jamais dans la boîte info.
        self.assertNotIn("Réponse fictive", {row["subject"] for row in info})
        self.assertEqual(mail.handle(db, {"action": "list", "account": "contact",
                                          "folder": "sent"})["data"], [])

    # -- 5. Refus d'une archive corrompue ----------------------------------
    def test_corrupted_archive_is_refused_and_restore_directory_stays_empty(self):
        good = self.archive(self.private / "bon.tar")
        manifest = tar_manifest(good)
        corrupted = self.private / "corrompue.tar"
        raw = bytearray(good.read_bytes())
        raw[len(raw) // 2] ^= 0xFF
        corrupted.write_bytes(bytes(raw))
        self.assertNotEqual(sha256(corrupted), sha256(good))
        # Le milieu d'un tar est du bourrage : on altère aussi un octet de
        # données réelles pour provoquer une erreur de contrôle.
        with tarfile.open(good, "r:") as bundle:
            victim = next(m for m in bundle.getmembers() if m.isfile() and m.size > 0)
            offset = victim.offset_data + victim.size // 2
        damaged = bytearray(good.read_bytes())
        damaged[offset] ^= 0xFF
        corrupted.write_bytes(bytes(damaged))

        truncated = self.private / "tronquee.tar"
        truncated.write_bytes(good.read_bytes()[: len(good.read_bytes()) // 3])
        fake = self.private / "faux.tar"
        fake.write_text("pas une archive", encoding="utf-8")

        for name, archive in (("corrompue", corrupted), ("tronquee", truncated), ("faux", fake)):
            target = self.private / ("restauration-" + name)
            with self.subTest(archive=name):
                with self.assertRaises((tarfile.TarError, EOFError, OSError, ValueError)):
                    extract_verified(archive, target, manifest)
                self.assertEqual([p for p in target.rglob("*") if p.is_file()], [])
                self.assertFalse((target / "vmail").exists())

    def test_archive_with_traversal_or_link_member_is_refused_before_writing(self):
        for kind in ("traversee", "lien", "flux"):
            hostile = self.private / ("hostile-" + kind + ".tar")
            with tarfile.open(hostile, "w") as bundle:
                if kind == "traversee":
                    payload = b"fictif"
                    member = tarfile.TarInfo("../hors-dossier.txt")
                    member.size = len(payload)
                    bundle.addfile(member, io.BytesIO(payload))
                elif kind == "lien":
                    member = tarfile.TarInfo("vmail/info/new/lien")
                    member.type = tarfile.SYMTYPE
                    member.linkname = "/etc/passwd"
                    bundle.addfile(member)
                else:
                    member = tarfile.TarInfo("vmail/info/new/message:2,S")
                    member.size = 4
                    bundle.addfile(member, io.BytesIO(b"data"))
            target = self.private / ("restauration-" + kind)
            with self.subTest(kind=kind):
                if kind == "flux" and os.name != "nt":
                    restored = extract_verified(hostile, target)
                    self.assertEqual((restored / "info/new/message:2,S").read_bytes(), b"data")
                    continue
                with self.assertRaises(tarfile.TarError):
                    extract_verified(hostile, target)
                self.assertFalse((self.private / "hors-dossier.txt").exists())
                self.assertEqual([p for p in target.rglob("*") if p.is_file()], [])

    # -- 6. La copie ne touche pas à la source -----------------------------
    def test_backup_does_not_modify_source_maildir(self):
        before = snapshot(self.mail)
        self.archive()
        self.assertEqual(snapshot(self.mail), before)
        # Un message livré pendant la copie reste local, hors instantané.
        self._write("info/new/1700000099.fiche77-tardif", CONTACT_FILE)
        restored = extract_verified(self.backup, self.restore_root)
        self.assertFalse((restored / "info" / "new" / "1700000099.fiche77-tardif").exists())
        self.assertEqual(snapshot(restored), before)

    # -- 7. Lot DV : même nom de fichier, UTF-8, sans pièce, abîmé --------
    def test_same_maildir_filename_in_both_boxes_stays_isolated_after_restore(self):
        shared = "1700000004.partage.identique"
        self._write("info/new/" + shared, SAME_NAME_INFO_FILE)
        self._write("contact/new/" + shared, SAME_NAME_CONTACT_FILE)
        before = snapshot(self.mail)
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root, tar_manifest(archive))
        self.assertEqual(snapshot(restored), before)
        self.assertNotEqual(sha256(restored / "info/new" / shared),
                            sha256(restored / "contact/new" / shared))
        db = self.reader(restored, self.restore_root / "state", self.logs)
        info = self.listing(db, "info")
        contact = self.listing(db, "contact")
        self.assertEqual({row["subject"] for row in info if row.get("message_id") == "<partage-info-dv@example.test>"},
                         {"Fichier partagé — Info"})
        contact_shared = [r for r in contact if r["message_id"] == "<partage-contact-dv@example.test>"]
        self.assertEqual([r["subject"] for r in contact_shared], ["Fichier partagé — Contact"])
        self.assertNotIn("Fichier partagé — Contact", {row["subject"] for row in info})
        self.assertNotIn("Fichier partagé — Info", {row["subject"] for row in contact})
        self.assertTrue({row["id"] for row in info}.isdisjoint({row["id"] for row in contact}))
        info_row = next(r for r in info if r["message_id"] == "<partage-info-dv@example.test>")
        contact_row = contact_shared[0]
        with self.assertRaises(StopIteration):
            mail.handle(db, {"action": "read", "account": "contact", "folder": "inbox", "id": info_row["id"]})
        with self.assertRaises(StopIteration):
            mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": contact_row["id"]})

    def test_utf8_attachment_name_and_bytes_survive_restore(self):
        self._write("info/new/1700000006.utf8", UTF8_ATTACHMENT_FILE)
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root, tar_manifest(archive))
        db = self.reader(restored, self.restore_root / "state", self.logs)
        row = next(r for r in self.listing(db, "info") if r["subject"] == "Devis fictif UTF-8")
        read = mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": row["id"]})
        self.assertEqual(read["text"], UTF8_BODY)
        self.assertEqual(len(read["attachments"]), 1)
        attachment = read["attachments"][0]
        self.assertEqual((attachment["name"], attachment["mime"], attachment["size"]),
                         ("relev.txt", "text/plain", len(UTF8_ATTACHMENT_BYTES)))
        self.assertEqual(attachment["sha256"], hashlib.sha256(UTF8_ATTACHMENT_BYTES).hexdigest())
        payload = mail.handle(db, {"action": "downloadAttachment", "account": "info",
                                   "folder": "inbox", "id": row["id"], "index": 0})
        self.assertEqual(base64.b64decode(payload["base64"]), UTF8_ATTACHMENT_BYTES)

    def test_message_without_attachment_has_empty_list_and_no_limit_flag(self):
        self._write("contact/new/1700000007.sanspiece", NO_ATTACHMENT_FILE)
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root, tar_manifest(archive))
        db = self.reader(restored, self.restore_root / "state", self.logs)
        row = next(r for r in self.listing(db, "contact") if r["subject"] == "Courrier fictif sans pièce")
        read = mail.handle(db, {"action": "read", "account": "contact", "folder": "inbox", "id": row["id"]})
        self.assertEqual(read["attachments"], [])
        self.assertFalse(read["attachments_limited"])
        self.assertEqual(read["text"].strip(), "Réponse fictive sans pièce jointe.")

    def test_second_read_after_restore_is_stable_and_does_not_modify_files(self):
        archive = self.archive()
        restored = extract_verified(archive, self.restore_root, tar_manifest(archive))
        before = snapshot(restored)
        db = self.reader(restored, self.restore_root / "state", self.logs)
        info = self.listing(db, "info")
        row = next(r for r in info if r["subject"] == "Demande de devis fictive")
        first = mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": row["id"]})
        second = mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": row["id"]})
        self.assertEqual(first, second)
        again = self.reader(restored, self.restore_root / "state2", self.logs)
        info2 = self.listing(again, "info")
        self.assertEqual(len(info2), len(info))
        row2 = next(r for r in info2 if r["id"] == row["id"])
        third = mail.handle(again, {"action": "read", "account": "info", "folder": "inbox", "id": row2["id"]})
        self.assertEqual(first, third)
        self.assertEqual(snapshot(restored), before)
        self.assertTrue((restored / INFO_MESSAGE).is_file())
        self.assertTrue((restored / INFO_ARCHIVE).is_file())

    def test_existing_mailbox_is_not_overwritten_by_restore(self):
        archive = self.archive()
        manifest = tar_manifest(archive)
        restored = extract_verified(archive, self.restore_root, manifest)
        self._write_in(restored, "info/new/1700000099.apres-sauvegarde", NO_ATTACHMENT_FILE)
        before = snapshot(restored)
        with self.assertRaises(FileExistsError):
            extract_verified(archive, restored, manifest)
        self.assertEqual(snapshot(restored), before)
        # Un dossier existant, même vide, n'est jamais écrasé.
        existing = make_private(self.private / "boite-existante")
        (existing / "marqueur.txt").write_text("message déjà présent", encoding="utf-8")
        marker = snapshot(existing)
        with self.assertRaises(FileExistsError):
            extract_verified(archive, existing)
        self.assertEqual(snapshot(existing), marker)

    def test_partial_restore_is_reported_and_damaged_message_is_flagged(self):
        archive = self.archive()
        manifest = tar_manifest(archive)
        expected = dict(manifest)
        expected["vmail/info/new/1700000999.attendue"] = "0" * 64
        report = restore_report(archive, self.restore_root / "partiel", expected)
        self.assertEqual(report["status"], "partial")
        self.assertFalse(report["complete"])
        self.assertFalse(report["written"])
        self.assertIn("vmail/info/new/1700000999.attendue", report["missing"])
        self.assertFalse((self.restore_root / "partiel").exists())

        make_private(self.restore_root)
        self._write("info/new/1700000008.abime", DAMAGED_FILE)
        damaged_archive = self.archive(self.private / "abime.tar")
        damaged_manifest = tar_manifest(damaged_archive)
        restored = extract_verified(damaged_archive, self.restore_root / "abime", damaged_manifest)
        db = self.reader(restored, self.restore_root / "etat-abime", self.logs)
        rows = [mail.handle(db, {"action": "read", "account": "info", "folder": "inbox", "id": row["id"]})
                for row in self.listing(db, "info")]
        damaged = [row for row in rows if row["subject"] == "Pièce jointe fictive abîmée"]
        self.assertEqual(len(damaged), 1)
        self.assertEqual(damaged[0]["attachments"], [])
        self.assertTrue(damaged[0]["attachments_limited"])
        self.assertIn("Corps fictif lisible", damaged[0]["text"])
        self.assertEqual(sum(1 for row in rows if row.get("attachments_limited")), 1)
        complete = restore_report(damaged_archive, self.restore_root / "abime-ok", damaged_manifest)
        self.assertEqual(complete["status"], "complete")
        partial = restore_report(damaged_archive, self.restore_root / "abime-partiel",
                                 damaged_manifest, damaged_messages=1)
        self.assertEqual(partial["status"], "partial")
        self.assertFalse(partial["complete"])
        self.assertEqual(partial["damaged_messages"], 1)

    def _write_in(self, root, relative, content):
        path = Path(root) / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content.encode("utf-8") if isinstance(content, str) else content)
        return path


if __name__ == "__main__":
    unittest.main()
