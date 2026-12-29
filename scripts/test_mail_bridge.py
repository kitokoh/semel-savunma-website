import base64
import csv
import hashlib
import json
import os
import tempfile
import io
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from mail_test_support import mail, windows_fixture_flags


class MailTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        windows_fixture_flags(self, mail, root)
        for key, value in {"MAIL": root, "STATE": root, "LOGS": [root / "mail.log"]}.items():
            p = patch.object(mail, key, value)
            p.start()
            self.addCleanup(p.stop)
        for name in mail.ACCOUNTS:
            (root / name / "new").mkdir(parents=True)
        self.db = mail.database()
        self.addCleanup(self.db.close)

    def call(self, action="list", folder="inbox", account="info", **kwargs):
        return mail.handle(self.db, dict(action=action, account=account, folder=folder, **kwargs))

    def test_manual_contacts_create_is_idempotent_and_preserves_archived(self):
        address = "fixture@example.com"
        self.assertEqual(self.call("contactsCreate", email=" Fixture@Example.COM "), {"created": True})
        self.assertEqual(self.call("contactsList")["data"][0]["email"], address)
        row = self.call("contactsList")["data"][0]
        self.assertIsNone(row["received"])
        self.assertIsNone(row["sent"])
        self.assertEqual(row["status"], "new")
        self.call("contactsUpdate", email=address, status="archived", category="administrative")
        self.assertEqual(self.call("contactsCreate", email="FIXTURE@EXAMPLE.COM"), {"created": False})
        row = self.call("contactsList", state="all")["data"][0]
        self.assertEqual((row["status"], row["category"]), ("archived", "administrative"))
        for invalid in ("invalid", "no-reply@example.com", "Bad <fixture@example.com>", None):
            with self.assertRaises(ValueError):
                self.call("contactsCreate", email=invalid)
        self.assertEqual(self.db.execute("select count(*) from address_book").fetchone()[0], 1)

    def test_history_import_preview_deduplicates_and_never_changes_existing_contacts(self):
        existing = "existing@example.com"
        self.call("contactsCreate", email=existing)
        before = self.call("contactsList", state="all")["data"][0]
        source = ('email,first_seen_utc,last_seen_utc,last_received_utc,last_sent_utc,received_headers,sent_headers,qualification\n'
                  'NEW@example.com,2026-01-01T00:00:00Z,2026-01-10T00:00:00Z,2026-01-08T00:00:00Z,2026-01-09T00:00:00Z,4,2,à examiner\n'
                  'new@example.com,2026-01-02T00:00:00Z,2026-01-12T00:00:00Z,2026-01-11T00:00:00Z,2026-01-09T00:00:00Z,5,3,à examiner\n'
                  'existing@example.com,2025-01-01T00:00:00Z,,,,1,0,à examiner\n'
                  'info@semelsavunma.com.tr,,,,,,,à examiner\n')
        preview = self.call("contactsImportPreview", name="old-contacts.csv", content=source)
        self.assertEqual((preview["total"], preview["new"], preview["existing"], preview["invalid"], preview["duplicates"]),
                         (2, 1, 1, 1, 1))
        self.assertEqual(self.db.execute("select count(*) from contact_import_batches").fetchone()[0], 0)
        result = self.call("contactsImport", name="old-contacts.csv", content=source, actor="admin-fixture")
        self.assertEqual(result["new"], 1)
        self.assertTrue(result["batch_id"])
        rows = {row["email"]: row for row in self.call("contactsList", state="all")["data"]}
        self.assertEqual(set(rows), {existing, "new@example.com"})
        self.assertEqual(rows[existing]["first_seen"], before["first_seen"])
        self.assertEqual(rows["new@example.com"]["source"], "history_import")
        self.assertEqual(rows["new@example.com"]["relationship"], "unknown")
        self.assertEqual(rows["new@example.com"]["last_seen"], mail.import_timestamp("2026-01-12T00:00:00Z"))
        self.assertEqual(rows["new@example.com"]["received"], mail.import_timestamp("2026-01-11T00:00:00Z"))
        self.assertEqual(rows["new@example.com"]["sent"], mail.import_timestamp("2026-01-09T00:00:00Z"))
        self.assertEqual((rows["new@example.com"]["received_count"], rows["new@example.com"]["sent_count"]), (5, 3))
        repeated = self.call("contactsImport", name="old-contacts.csv", content=source, actor="admin-fixture")
        self.assertTrue(repeated["already_imported"])
        self.assertEqual(self.db.execute("select count(*) from address_book").fetchone()[0], 2)

    def test_history_import_undo_preserves_contact_changed_after_import(self):
        source = "email;first_seen_utc\nnew@example.com;2026-01-01T00:00:00Z\n"
        imported = self.call("contactsImport", name="contacts.csv", content=source, actor="admin-fixture")
        self.assertEqual(imported["new"], 1)
        self.call("contactsUpdate", email="new@example.com", status="reviewed", category="general", relationship="customer")
        undone = self.call("contactsImportUndo", batch_id=imported["batch_id"])
        self.assertEqual(undone, {"undone": True, "removed": 0, "kept": 1})
        row = self.call("contactsList", state="all")["data"][0]
        self.assertEqual((row["status"], row["relationship"]), ("reviewed", "customer"))

    def test_history_import_undo_removes_only_untouched_imported_rows(self):
        source = "BEGIN:VCARD\nVERSION:3.0\nEMAIL:new@example.com\nEND:VCARD\n"
        imported = self.call("contactsImport", name="contacts.vcf", content=source, actor="admin-fixture")
        self.assertEqual(imported["new"], 1)
        undone = self.call("contactsImportUndo", batch_id=imported["batch_id"])
        self.assertEqual(undone, {"undone": True, "removed": 1, "kept": 0})
        self.assertEqual(self.db.execute("select count(*) from address_book").fetchone()[0], 0)

    def test_history_import_incomplete_rows_and_grouped_vcards(self):
        csv = "\ufeffNom;Adresse électronique\nAndré;one@example.org\nIncomplet\n"
        result = self.call("contactsImportPreview", name="export.csv", content=csv)
        self.assertEqual((result["new"], result["invalid"]), (1, 1))
        vcf = "BEGIN:VCARD\r\nVERSION:3.0\r\nitem1.EMAIL;TYPE=WORK:one@exam\r\n ple.org\r\nEMAILNOTE:ignore@example.org\r\nEND:VCARD\r\n"
        result = self.call("contactsImportPreview", name="export.vcf", content=vcf)
        self.assertEqual([row["email"] for row in result["rows"]], ["one@example.org"])

    def test_history_import_rejects_missing_email_header_and_bad_batch_id(self):
        with self.assertRaisesRegex(ValueError, "CONTACT_IMPORT_HEADERS"):
            self.call("contactsImportPreview", name="wrong.csv", content="name,phone\nExample,123\n")
        with self.assertRaises(ValueError):
            self.call("contactsImportUndo", batch_id="not-a-batch")

    def test_inbox(self):
        f = mail.MAIL / "info/new/example"
        f.write_bytes(b"From: client@example.com\r\nReply-To: reply@example.com\r\n"
                      b"Subject: =?utf-8?q?Re=C3=A7u?=\r\n\r\nMessage")
        row = self.call()["data"][0]
        self.assertEqual(row["subject"], "Reçu")
        self.assertNotIn("text", row)
        detail = self.call("read", id=row["id"])
        self.assertEqual(detail["text"], "Message")
        self.assertEqual(detail["reply_to"], ["reply@example.com"])
        self.assertEqual(self.call(account="contact")["data"], [])
        with self.assertRaises(StopIteration):
            self.call("read", account="contact", id=row["id"])
        with self.assertRaises(ValueError):
            self.call(account="../root")

    def test_log(self):
        mail.LOGS[0].write_text(
            "2026-01-01T01:00:00+00:00 server postfix/qmgr[1]: ABC: from=<info@semelsavunma.com.tr>, size=32\n"
            "2026-01-01T01:00:01+00:00 server postfix/smtp[2]: ABC: to=<test@example.com>, status=sent\n")
        item = self.call(folder="sent")["data"][0]
        self.assertTrue(item["logOnly"])
        self.assertEqual(item["last_event"], "sent")
        self.assertFalse(self.call(folder="sent", account="contact")["data"])

    @patch("mail_bridge.Relay")
    def test_submit_once(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.queue = "ABC"
        data = dict(to="test@example.com", subject="Bonjour", body="Réponse", nonce=str(mail.uuid.uuid4()))
        self.call("send", **data)
        self.call("send", **data)
        relay.send_message.assert_called_once()
        self.assertEqual(self.call("read", folder="sent", id=data["nonce"])["text"], "Réponse")
        self.assertEqual(self.call(folder="sent")["data"][0]["last_event"], "queued")
        with self.assertRaises(ValueError):
            self.call("send", account="contact", **data)

    def deliver(self, account, name, sender, *headers, at=None):
        path = mail.MAIL / account / "new" / name
        path.write_bytes(("\r\n".join([f"From: {sender}", "Subject: Don’t collect", *headers])
                          + "\r\n\r\nDon't collect this body").encode())
        if at is not None:
            os.utime(path, ns=(at, at))
        return path

    def scan(self, account="info", limit=1):
        scan = mail.InboxScan(self.db, account)
        try:
            for _ in range(100):
                if scan.slice(self.db, limit):
                    return
            self.fail("bounded scan did not finish")
        finally:
            scan.close()

    def test_header_only_background_observation_no_historical_backfill(self):
        started = self.db.execute("select started from address_book_sync where account='info'").fetchone()[0]
        self.deliver("info", "old", "old@example.com", at=started - 10**9)
        self.deliver("info", "new", "Untrusted name <Observed@Example.com>",
                     "Reply-To: injected@example.com", "Bcc: hidden@example.com")
        self.deliver("contact", "new", "observed@example.com")
        self.deliver("info", "auto", "auto@example.com", "Auto-Submitted: auto-replied")
        self.deliver("info", "bounce", "bounce@example.com")
        self.deliver("info", "multipart", "relay@example.com", "Content-Type: multipart/report; report-type=delivery-status")
        self.deliver("info", "list", "candidate@example.com", "List-Id: newsletter.example.com")
        self.deliver("info", "duplicate", "one@example.com", "From: two@example.com")
        self.deliver("info", "internal", "internal@semelsavunma.com.tr")
        self.deliver("info", "several", "first@example.com, second@example.com")
        # No Mailbox list/read API call is needed for observation.
        self.scan()
        self.scan("contact")
        self.scan()
        rows = self.call("contactsList")["data"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["email"], "observed@example.com")
        self.assertEqual(rows[0]["status"], "new")
        self.assertEqual(rows[0]["category"], "general")
        self.assertIsNotNone(rows[0]["received"])
        self.assertIsNone(rows[0]["sent"])
        self.assertNotIn("Don’t collect", repr(rows))
        self.assertEqual(self.db.execute("select count(*) from address_book_sync").fetchone()[0], 2)
        self.assertGreater(self.db.execute("select checkpoint from address_book_sync where account='info'").fetchone()[0], started)

    def test_sync_restarts_on_persistence_failure_without_advancing_cursor(self):
        before = self.db.execute("select checkpoint from address_book_sync where account='info'").fetchone()[0]
        self.deliver("info", "new", "sender@example.com")
        scan = mail.InboxScan(self.db, "info")
        with patch.object(mail, "observe", side_effect=mail.sqlite3.OperationalError("synthetic")):
            with self.assertRaises(mail.sqlite3.Error):
                scan.slice(self.db)
        scan.close()
        self.assertEqual(self.db.execute("select checkpoint from address_book_sync where account='info'").fetchone()[0], before)
        self.scan()
        self.assertEqual(self.call("contactsList")["data"][0]["email"], "sender@example.com")

    def test_cursor_survives_reopen_without_resetting_activation(self):
        first = self.db.execute("select started from address_book_sync where account='info'").fetchone()[0]
        self.deliver("info", "old", "old@example.com", at=first - 1)
        self.deliver("info", "one", "one@example.com")
        self.scan()
        checkpoint = self.db.execute("select checkpoint from address_book_sync where account='info'").fetchone()[0]
        restarted = mail.database()
        self.addCleanup(restarted.close)
        self.assertEqual(restarted.execute("select started, checkpoint from address_book_sync where account='info'").fetchone(),
                         (first, checkpoint))
        self.deliver("info", "two", "two@example.com")
        scan = mail.InboxScan(restarted, "info")
        try:
            for _ in range(100):
                if scan.slice(restarted):
                    break
            else:
                self.fail("bounded scan did not finish after reopening")
        finally:
            scan.close()
        self.assertEqual({row["email"] for row in mail.handle(restarted, {"action":"contactsList"})["data"]},
                         {"one@example.com", "two@example.com"})

    def test_retrying_a_pre_activation_accepted_send_does_not_add_contact(self):
        draft = dict(to="prior@example.com", subject="Historic", body="Historic", nonce=str(mail.uuid.uuid4()))
        self.db.execute("insert into sent values (?,?,?,?,?,?,?,?)",
                        (draft["nonce"], "info", "2000-01-01T00:00:00+00:00", draft["to"],
                         draft["subject"], draft["body"], "PS", "queued"))
        self.db.commit()
        self.assertEqual(self.call("send", **draft), {"id":draft["nonce"]})
        self.assertEqual(self.call("contactsList")["data"], [])

    def test_service_actions_observes_inbox_without_request(self):
        self.deliver("info", "new", "fresh@example.com")
        # Call the live server's idle loop directly without opening a socket.
        server = object.__new__(mail.MailServer)
        server.db = self.db
        server.scans = {}
        server.next_scan = {account: 0 for account in mail.ACCOUNTS}
        server.service_actions()
        self.assertEqual(self.call("contactsList")["data"][0]["email"], "fresh@example.com")

    @patch("mail_bridge.Relay")
    def test_acceptance_dedup_and_qualification_are_independent(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.queue = "ABC"
        dest = "contact-new@example.com"
        data = dict(to=dest, subject="Fixture", body="Fixture only", nonce=str(mail.uuid.uuid4()))
        self.assertEqual(self.call("contactsList")["data"], [])
        self.call("send", **data)
        self.call("send", **data)
        relay.send_message.assert_called_once()
        row = self.call("contactsList")["data"][0]
        self.assertIsNotNone(row["sent"])
        self.assertIsNone(row["received"])
        self.call("contactsUpdate", email=dest, status="reviewed", category="administrative")
        self.deliver("info", "new", dest)
        self.scan()
        [row] = self.call("contactsList")["data"]
        self.assertEqual(row["status"], "reviewed")
        self.assertEqual(row["category"], "administrative")
        self.assertIsNotNone(row["received"])
        self.assertIsNotNone(row["sent"])
        self.call("contactsUpdate", email=dest, status="archived", category="administrative")
        self.assertEqual(self.call("contactsList")["data"], [])
        self.assertEqual(self.call("contactsList", state="archived")["data"][0]["email"], dest)
        with self.assertRaises(ValueError):
            self.call("contactsUpdate", email=dest, status="automatic", category="administrative")

    @patch("mail_bridge.Relay")
    def test_rejected_send_does_not_add_contact_and_bookkeeping_failure_does_not_reject_accepted_send(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.send_message.side_effect = mail.smtplib.SMTPRecipientsRefused({})
        data = dict(to="rejected@example.com", subject="Synthetic", body="Synthetic", nonce=str(mail.uuid.uuid4()))
        with self.assertRaises(mail.smtplib.SMTPRecipientsRefused):
            self.call("send", **data)
        self.assertEqual(self.call("contactsList")["data"], [])
        relay.send_message.side_effect = None
        relay.queue = "OK"
        with patch.object(mail, "observe", side_effect=mail.sqlite3.OperationalError("synthetic")):
            self.assertEqual(self.call("send", **data), {"id":data["nonce"]})

    def test_csv_is_minimal_filtered_and_formula_safe(self):
        mail.observe(self.db, [("+formula@example.com", 123, 123, None), ("other@example.com", 456, None, 456)])
        result = self.call("contactsExport", q="formula")["csv"]
        [row] = list(csv.DictReader(io.StringIO(result)))
        self.assertEqual(row, {"email": "'+formula@example.com", "status": "new", "category": "general",
                               "inbox_sender_unverified": "1", "sent_to": "0"})
        with patch.object(mail, "CONTACT_EXPORT_LIMIT", 1):
            self.assertEqual(self.call("contactsExport"), {"too_many":True})

    def test_contact_probe_checks_schema_only_and_rejects_an_old_table(self):
        handler = object.__new__(mail.Handler)
        handler.server = type("Fixtures", (), {"db": self.db})()
        handler.path = "/contacts-health"
        traces = []
        self.db.set_trace_callback(traces.append)
        try:
            with patch.object(handler, "send_response") as response, patch.object(handler, "end_headers"), \
                    patch.object(mail, "handle", side_effect=AssertionError("health must not dispatch data actions")):
                handler.do_HEAD()
                response.assert_called_once_with(204)
            self.assertEqual([statement.lower() for statement in traces], ["pragma table_info(address_book)"])
            self.db.execute("alter table address_book rename to old_fixture")
            self.db.execute("create table address_book (email text primary key)")
            with patch.object(handler, "send_response") as response, patch.object(handler, "end_headers"):
                handler.do_HEAD()
                response.assert_called_once_with(503)
            (mail.MAIL / "info" / "cur").mkdir(exist_ok=True)
            (mail.MAIL / "contact" / "cur").mkdir(exist_ok=True)
            handler.path = "/health"
            with patch.object(handler, "send_response") as response, patch.object(handler, "end_headers"):
                handler.do_HEAD()
                response.assert_called_once_with(503)
        finally:
            self.db.set_trace_callback(None)

    def test_contact_timestamp_and_category_filters_stay_consistent(self):
        nanos = 1_978_089_200_123_000_000
        self.deliver("info", "new", "fixture@example.org", at=nanos)
        self.scan()
        expected = nanos // 10**6
        result = self.call("contactsList", category="general")
        self.assertEqual(result["data"][0]["first_seen"], expected)
        self.assertEqual(result["data"][0]["received"], expected)
        self.assertEqual(self.call("contactsList", category="team")["data"], [])
        self.assertNotIn("fixture@example.org", self.call("contactsExport", category="team")["csv"])
        self.assertIn("fixture@example.org", self.call("contactsExport", category="general")["csv"])
        self.assertEqual(self.call("contactsList", q="İ"*180)["data"], [])

    def test_health_checks_private_transport_without_reading_or_sending_messages(self):
        handler = object.__new__(mail.Handler)
        handler.path = "/health"
        handler.server = SimpleNamespace(db=self.db)
        with patch.object(handler, "send_response") as status, patch.object(handler, "end_headers"), \
                patch.object(mail, "handle", side_effect=AssertionError("health must not open mail")):
            handler.do_HEAD()
            status.assert_called_once_with(503)
            for account in mail.ACCOUNTS:
                (mail.MAIL / account / "cur").mkdir()
            status.reset_mock()
            handler.do_HEAD()
            status.assert_called_once_with(204)
            handler.path = "/"
            status.reset_mock()
            handler.do_HEAD()
            status.assert_called_once_with(404)

    def test_unix_http_rejects_declared_size_before_reading_payload(self):
        handler = object.__new__(mail.Handler)
        handler.headers = {"Content-Length": str(mail.REQUEST_BYTES + 1)}
        with patch.object(handler, "json_response") as send:
            handler.do_POST()
            send.assert_called_once_with(413, {"reason": "ATTACHMENT_GATEWAY_LIMIT"})

    def test_attachment_metadata_is_separate_from_explicit_download(self):
        msg = mail.EmailMessage(policy=mail.policy.SMTP)
        msg["From"], msg["To"], msg["Subject"] = "admin@example.org", "info"+mail.DOMAIN, "Scheduling"
        msg.set_content("Please review the agenda.")
        msg.add_attachment(b"Monday agenda", maintype="text", subtype="plain", filename="../../agenda.txt")
        msg.add_attachment(b"<html><script>bad()</script></html>", maintype="text", subtype="html", filename="agenda.html")
        msg.add_attachment(b"PK\x03\x04old archive", maintype="application", subtype="zip", filename="agenda.pdf")
        f = mail.MAIL / "info/new/fixture"
        f.write_bytes(msg.as_bytes())
        [summary] = self.call()["data"]
        self.assertNotIn("attachments", summary)
        detail = self.call("read", id=summary["id"])
        self.assertEqual(detail["text"].strip(), "Please review the agenda.")
        self.assertEqual(detail["attachments"], [{"index":0,"name":"agenda.txt","mime":"text/plain","size":13,
                                                  "sha256":hashlib.sha256(b"Monday agenda").hexdigest()}])
        self.assertTrue(detail["attachments_limited"])
        self.assertNotIn("Monday agenda", repr(detail))
        saved = self.call("downloadAttachment", id=summary["id"], index=0)
        self.assertEqual(base64.b64decode(saved["base64"]), b"Monday agenda")
        with self.assertRaises(FileNotFoundError):
            self.call("downloadAttachment", account="contact", id=summary["id"], index=0)
        with self.assertRaises(FileNotFoundError):
            self.call("downloadAttachment", id=summary["id"], index=1)

    def test_attachment_fingerprint_over_private_http_handler(self):
        local_file = mail.MAIL / "info/new/fixture-http"

        def fixture(content):
            msg = mail.EmailMessage(policy=mail.policy.SMTP)
            msg["From"], msg["To"], msg["Subject"] = "office@example.org", "info" + mail.DOMAIN, "Fixture"
            msg.set_content("Synthetic notes.")
            msg.add_attachment(content, maintype="text", subtype="plain", filename="notes.txt")
            local_file.write_bytes(msg.as_bytes())

        # Read the real HTTP handler with in-memory streams. No sockets or
        # relay. Tests of the TypeScript router refuse the altered response.
        def request(payload):
            body = json.dumps(payload).encode()
            handler = object.__new__(mail.Handler)
            handler.server = SimpleNamespace(db=self.db)
            handler.headers = {"Content-Length": str(len(body))}
            handler.rfile = io.BytesIO(body)
            handler.wfile = io.BytesIO()
            with patch.object(handler, "send_response") as status, patch.object(handler, "send_header"), \
                    patch.object(handler, "end_headers"):
                handler.do_POST()
                status.assert_called_once_with(200)
            return json.loads(handler.wfile.getvalue())

        fixture(b"abcd")
        box = {"account": "info", "folder": "inbox"}
        item = request({**box,"action":"list"})["data"][0]
        detail = request({**box,"action":"read","id":item["id"]})
        chosen = detail["attachments"][0]
        self.assertEqual(chosen["sha256"], hashlib.sha256(b"abcd").hexdigest())
        self.assertNotIn("base64", chosen)
        # Fixed filename and same decoded byte count, but different content.
        fixture(b"efgh")
        changed = request({**box,"action":"read","id":item["id"]})["attachments"][0]
        self.assertEqual(changed["size"], chosen["size"])
        self.assertNotEqual(changed["sha256"], chosen["sha256"])
        file = request({**box,"action":"downloadAttachment","id":item["id"],"index":0})
        self.assertEqual(base64.b64decode(file["base64"]), b"efgh")
        self.assertNotEqual(hashlib.sha256(base64.b64decode(file["base64"])).hexdigest(), chosen["sha256"])

    def test_corrupt_archive_cannot_be_downloaded_but_text_remains_visible(self):
        key = str(mail.uuid.uuid4())
        self.db.execute("insert into sent values (?,?,?,?,?,?,?,?)",
                        (key, "info", "2026-01-01T00:00:00Z", "fixture@example.org",
                         "Agenda fixture", "Notes fictives", "FIXTURE", "queued"))
        self.db.execute("insert into sent_attachments values (?,?,?,?,?)",
                        (key, 0, "agenda.txt", "text/plain", b"Fixture"))
        self.db.commit()
        detail = self.call("read", folder="sent", id=key)
        self.assertEqual(detail["attachments"][0]["sha256"], hashlib.sha256(b"Fixture").hexdigest())
        self.assertEqual(self.call("downloadAttachment", folder="sent", id=key, index=0)["base64"],
                         base64.b64encode(b"Fixture").decode())
        for name, mime, content, ordinal in (
            ("agenda.txt", "application/pdf", b"Fixture", 0),
            ("../agenda.txt", "text/plain", b"Fixture", 0),
            ("agenda.txt", "text/plain", b"\x00binary", 0),
            ("agenda.txt", "text/plain", b"Fixture", 2),
            ("agenda.txt", "text/plain", b"x" * (mail.ATTACHMENT_BYTES + 1), 0),
        ):
            with self.subTest(name=name,mime=mime,ordinal=ordinal):
                self.db.execute("delete from sent_attachments where id=?", (key,))
                self.db.execute("insert into sent_attachments values (?,?,?,?,?)", (key, ordinal, name, mime, content))
                self.db.commit()
                detail = self.call("read", folder="sent", id=key)
                self.assertEqual(detail["text"], "Notes fictives")
                self.assertEqual(detail["attachments"], [])
                self.assertTrue(detail["attachments_limited"])
                with self.assertRaises(mail.AttachmentError):
                    self.call("downloadAttachment", folder="sent", id=key, index=0)

    def test_quoted_printable_utf8_attachment_within_decoded_limit_round_trips(self):
        # A normal mail client may encode a non-ASCII text attachment with
        # quoted-printable. The wire size is not the attachment file size.
        text = "é" * (mail.ATTACHMENT_BYTES * 11 // 30)
        expected = text.encode("utf-8") + b"\r\n"
        msg = mail.EmailMessage(policy=mail.policy.SMTP)
        msg["From"], msg["To"], msg["Subject"] = "office@example.org", "info" + mail.DOMAIN, "Meeting notes"
        msg.set_content("Please see the fixture notes.")
        msg.add_attachment(text, subtype="plain", filename="notes.txt", cte="quoted-printable")
        wire = msg.as_bytes()
        [attachment] = list(msg.iter_attachments())
        self.assertGreater(len(attachment.get_payload()), mail.ATTACHMENT_BYTES * 2)
        self.assertLess(len(wire), mail.MAIL_READ_BYTES)
        self.assertLess(len(expected), mail.ATTACHMENT_BYTES)

        (mail.MAIL / "info/new/quoted-printable-notes").write_bytes(wire)
        [summary] = self.call()["data"]
        self.assertNotIn("attachments", summary)
        detail = self.call("read", id=summary["id"])
        self.assertEqual(detail["text"].strip(), "Please see the fixture notes.")
        self.assertEqual(detail["attachments"], [{"index": 0, "name": "notes.txt",
                                                   "mime": "text/plain", "size": len(expected),
                                                   "sha256": hashlib.sha256(expected).hexdigest()}])
        self.assertFalse(detail["attachments_limited"])
        file = self.call("downloadAttachment", id=summary["id"], index=0)
        self.assertTrue(base64.b64decode(file["base64"], validate=True) == expected)

    def test_quoted_printable_decoded_size_limit_still_applies(self):
        msg = mail.EmailMessage(policy=mail.policy.SMTP)
        msg.set_content("Fixture body")
        msg.add_attachment("é" * 25, subtype="plain", filename="notes.txt", cte="quoted-printable")
        raw = msg.as_bytes()
        with patch.object(mail, "ATTACHMENT_BYTES", 50):
            detail = mail.contents(raw, True)
        self.assertEqual(detail["attachments"], [])
        self.assertTrue(detail["attachments_limited"])
        self.assertEqual(detail["text"].strip(), "Fixture body")

    def test_named_text_part_without_disposition_is_not_forwarded_as_message_body(self):
        raw = b"From: fixture@example.org\r\nContent-Type: text/plain; name=agenda.txt\r\n\r\nLocal file"
        parsed = mail.contents(raw, True)
        self.assertNotIn("text", parsed)
        self.assertEqual(parsed["attachments"][0]["name"], "agenda.txt")
        self.assertNotIn("Local file", repr(parsed))

    @patch("mail_bridge.Relay")
    def test_attachments_are_sent_and_archived_with_thread_and_idempotency(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.queue = "ABC"
        fixture = dict(to="office@example.org", subject="Scheduling", body="Signed minutes",
                       nonce=str(mail.uuid.uuid4()), messageId="<minutes@example.org>", attachments=[
                           {"name":"minutes.txt","base64":base64.b64encode(b"Tuesday at 2").decode()},
                       ])
        result = self.call("send", **fixture)
        self.assertEqual(result, {"id":fixture["nonce"]})
        self.assertEqual(self.call("send", **fixture), result)
        relay.send_message.assert_called_once()
        wire = relay.send_message.call_args.args[0]
        self.assertEqual(wire["In-Reply-To"], fixture["messageId"])
        self.assertEqual(wire["References"], fixture["messageId"])
        [part] = list(wire.iter_attachments())
        self.assertEqual(part.get_filename(), "minutes.txt")
        self.assertEqual(part.get_content_disposition(), "attachment")
        self.assertEqual(part.get_payload(decode=True), b"Tuesday at 2")
        self.assertEqual(self.call("read", folder="sent", id=result["id"])["attachments"][0]["name"], "minutes.txt")
        self.assertEqual(self.call("downloadAttachment", folder="sent", id=result["id"], index=0)["base64"],
                         fixture["attachments"][0]["base64"])
        for change in ({"messageId":"<different@example.org>"}, {"attachments":[]},
                       {"attachments":[{"name":"minutes.txt","base64":"bmV3"}]}):
            with self.assertRaises(ValueError):
                self.call("send", **{**fixture, **change})
        relay.send_message.assert_called_once()

    @patch("mail_bridge.Relay")
    def test_five_mib_passes_when_complete_mime_fits_advertised_local_limit(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.esmtp_features = {"size": "7800000"}
        relay.queue = "FIXTURE"
        encoded = lambda n: base64.b64encode(b"x" * n).decode()
        attachments = [
            {"name": "agenda.txt", "base64": encoded(mail.ATTACHMENT_BYTES)},
            {"name": "minutes.txt", "base64": encoded(mail.ATTACHMENT_TOTAL - mail.ATTACHMENT_BYTES)},
        ]
        fields = dict(to="office@example.org", subject="Meeting", body="Réunion" * 6000,
                      nonce=str(mail.uuid.uuid4()), attachments=attachments)
        relay.send_message.side_effect = lambda message, **kwargs: self.assertLess(
            len(message.as_bytes(policy=mail.policy.SMTP)), int(relay.esmtp_features["size"]))
        self.call("send", **fields)
        relay.ehlo_or_helo_if_needed.assert_called_once()
        relay.send_message.assert_called_once()
        [first, second] = self.call("read", folder="sent", id=fields["nonce"])["attachments"]
        self.assertEqual(first["size"], mail.ATTACHMENT_BYTES)
        self.assertEqual(first["size"]+second["size"], mail.ATTACHMENT_TOTAL)
        self.assertEqual(self.call("downloadAttachment", folder="sent", id=fields["nonce"], index=0)["base64"],
                         attachments[0]["base64"])

    @patch("mail_bridge.Relay")
    def test_ambiguous_smtp_attachment_stays_unknown_and_nonce_does_not_resubmit(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.esmtp_features = {}
        relay.send_message.side_effect = mail.smtplib.SMTPServerDisconnected("fixture disconnect")
        nonce = str(mail.uuid.uuid4())
        content = base64.b64encode(b"Meeting at 09:00").decode()
        fields = dict(to="office@example.org", subject="Meeting", body="Fixture message", nonce=nonce,
                      attachments=[{"name": "notes.txt", "base64": content}])
        with self.assertRaises(mail.smtplib.SMTPServerDisconnected):
            self.call("send", **fields)
        [sent] = self.call(folder="sent")["data"]
        self.assertEqual(sent["last_event"], "unknown")
        self.assertNotIn("attachments", sent)
        self.assertEqual(self.call("downloadAttachment", folder="sent", id=nonce, index=0)["base64"], content)
        self.assertEqual(self.call("contactsList")["data"], [])
        with self.assertRaises(ValueError):
            self.call("send", **fields)
        relay.send_message.assert_called_once()

    @patch("mail_bridge.Relay")
    def test_advertised_smtp_size_rejects_before_queue_or_database_write(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        # The raw file fits. The entire encoded MIME message does not.
        relay.esmtp_features = {"size": "490"}
        payload = [{"name": "agenda.txt", "base64":base64.b64encode(b"x"*256).decode()}]
        with self.assertRaises(mail.AttachmentError) as refusal:
            self.call("send", to="office@example.org", subject="Meeting", body="Agenda",
                      nonce=str(mail.uuid.uuid4()), attachments=payload)
        self.assertEqual(refusal.exception.reason, "ATTACHMENT_SMTP_SIZE")
        relay.send_message.assert_not_called()
        self.assertEqual(self.db.execute("select count(*) from sent").fetchone()[0], 0)

    @patch.object(mail.Relay, "_get_socket")
    def test_mock_ehlo_size_refusal_sends_neither_envelope_nor_data(self, connect):
        sock = connect.return_value
        sock.makefile.return_value = io.BytesIO(
            b"220 ready\r\n250-localhost\r\n250 SIZE 490\r\n221 bye\r\n")
        payload = [{"name": "agenda.txt", "base64":base64.b64encode(b"x"*256).decode()}]
        with self.assertRaises(mail.AttachmentError) as refusal:
            self.call("send", to="office@example.org", subject="Meeting", body="Agenda",
                      nonce=str(mail.uuid.uuid4()), attachments=payload)
        self.assertEqual(refusal.exception.reason, "ATTACHMENT_SMTP_SIZE")
        wire = b"".join(part.args[0] for part in sock.sendall.call_args_list).upper()
        self.assertIn(b"EHLO ", wire)
        self.assertNotIn(b"MAIL FROM", wire)
        self.assertNotIn(b"DATA\r\n", wire)

    @patch("mail_bridge.Relay")
    def test_explicit_smtp_552_keeps_no_archive_and_exposes_no_private_relay_text(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.esmtp_features = {}
        relay.send_message.side_effect = mail.smtplib.SMTPDataError(552, b"fixture private relay details")
        with self.assertRaises(mail.AttachmentError) as refusal:
            self.call("send", to="office@example.org", subject="Meeting", body="Agenda",
                      nonce=str(mail.uuid.uuid4()), attachments=[{"name": "agenda.txt", "base64":"aGk="}])
        self.assertEqual(refusal.exception.reason, "ATTACHMENT_SMTP_REJECTED")
        self.assertNotIn("private", str(refusal.exception))
        self.assertEqual(self.db.execute("select count(*) from sent").fetchone()[0], 0)
        self.assertEqual(self.db.execute("select count(*) from sent_attachments").fetchone()[0], 0)

    @patch("mail_bridge.Relay")
    def test_rejected_smtp_does_not_leave_downloadable_attachment(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.send_message.side_effect = mail.smtplib.SMTPRecipientsRefused({})
        fixture = dict(to="office@example.org", subject="Meeting", body="Signed minutes",
                       nonce=str(mail.uuid.uuid4()), attachments=[{"name":"minutes.txt","base64":"aGk="}])
        with self.assertRaises(mail.smtplib.SMTPRecipientsRefused):
            self.call("send", **fixture)
        self.assertEqual(self.db.execute("select count(*) from sent_payloads").fetchone()[0], 0)
        self.assertEqual(self.db.execute("select count(*) from sent_attachments").fetchone()[0], 0)

    @patch("mail_bridge.Relay")
    def test_blocks_bad_content_count_or_total_before_smtp(self, mock):
        options = dict(to="office@example.org", subject="Agenda", body="Fixture", nonce=str(mail.uuid.uuid4()))
        def data(name, raw):
            return {"name":name,"base64":base64.b64encode(raw).decode()}
        small = data("agenda.txt", b"Time 09:00")
        active_pdf = data("agenda.pdf", b"%PDF-1.7\n<</OpenAction something>>\n%%EOF")
        disallowed = [[data("agenda.html", b"HTML")], [active_pdf], [data("agenda.txt", b"#!/bin/sh")],
                      [data("agenda.png",b"NOT PNG")], [data("agenda.pdf",b"NOT PDF")], [small]*4,
                      [{"name":"agenda.txt","base64":"bad?"}], [data("agenda.txt", b"x"*(mail.ATTACHMENT_BYTES+1))],
                      [data("agenda.txt", b"x"*mail.ATTACHMENT_BYTES)]*2+[small]]
        for attachments in disallowed:
            with self.subTest(count=len(attachments)):
                with self.assertRaises(mail.AttachmentError):
                    self.call("send", **options, attachments=attachments)
        mock.assert_not_called()
        self.assertEqual(self.db.execute("select count(*) from sent").fetchone()[0], 0)

    def _sent_rows(self, account, folder="sent"):
        return self.call("list", account=account, folder=folder)["data"]

    @patch("mail_bridge.Relay")
    def test_two_fictive_mailboxes_keep_their_identity_in_headers_envelope_reply_forward_and_archive(self, mock):
        # Deux boîtes fictives, un pont local simulé : aucun vrai courriel.
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.queue = "ABC"
        accounts = ("info", "contact")
        addresses = {account: account + mail.DOMAIN for account in accounts}
        dest = "tiers-fictif@example.test"

        # 1. En-têtes et enveloppe : chaque boîte écrit SON From et SON expéditeur SMTP.
        for account in accounts:
            with self.subTest(account=account):
                relay.send_message.reset_mock()
                self.call("send", account=account, to=dest, subject="Bonjour", body="Message",
                          nonce=str(mail.uuid.uuid4()))
                call = relay.send_message.call_args
                wire = call.args[0].as_bytes(policy=mail.policy.SMTP)
                header = mail.BytesHeaderParser(policy=mail.policy.default).parsebytes(wire)["From"]
                self.assertEqual([(a.display_name, a.addr_spec) for a in header.addresses],
                                 [("SEMEL Savunma", addresses[account])])
                self.assertEqual(call.kwargs, {"from_addr": addresses[account], "to_addrs": [dest]})

        # 2. Réponse : depuis la boîte qui a reçu, avec le fil d'origine.
        received = ("From: Client Fictif <client-fictif@example.test>\r\n"
                    "To: info@semelsavunma.com.tr\r\n"
                    "Subject: Demande de devis\r\n"
                    "Message-ID: <fil-fictif@example.test>\r\n"
                    "Reply-To: reply@example.test\r\n\r\nBonjour.\r\n")
        path = mail.MAIL / "info" / "new" / "fil.eml"
        path.write_bytes(received.encode())
        item = next(i for i in self._sent_rows("info", "inbox") if i["subject"] == "Demande de devis")
        lu = self.call("read", account="info", folder="inbox", id=item["id"])
        self.assertEqual(lu["reply_to"], ["reply@example.test"])
        relay.send_message.reset_mock()
        self.call("send", account="info", to=lu["reply_to"][0], subject="Re: Demande de devis",
                  body="Réponse", nonce=str(mail.uuid.uuid4()), messageId=lu["message_id"])
        call = relay.send_message.call_args
        wire = call.args[0].as_bytes(policy=mail.policy.SMTP)
        self.assertIn(b"In-Reply-To: <fil-fictif@example.test>", wire)
        self.assertEqual(call.kwargs["from_addr"], addresses["info"])
        self.assertEqual(call.kwargs["to_addrs"], ["reply@example.test"])

        # 3. Transfert : depuis contact, vers un tiers, fil d'origine conservé.
        relay.send_message.reset_mock()
        self.call("send", account="contact", to=dest, subject="Tr: Demande de devis", body="Transfert",
                  nonce=str(mail.uuid.uuid4()), messageId="<fil-fictif@example.test>")
        call = relay.send_message.call_args
        wire = call.args[0].as_bytes(policy=mail.policy.SMTP)
        self.assertIn(b"From: SEMEL Savunma <contact@semelsavunma.com.tr>", wire)
        self.assertIn(b"In-Reply-To: <fil-fictif@example.test>", wire)
        self.assertEqual(call.kwargs["from_addr"], addresses["contact"])
        self.assertEqual(call.kwargs["to_addrs"], [dest])

        # 4. Envoyés : chaque boîte ne voit que ses propres messages, avec son adresse.
        envoyes = {account: self._sent_rows(account) for account in accounts}
        for account, rows in envoyes.items():
            self.assertTrue(rows)
            self.assertEqual([row["from"] for row in rows], [addresses[account]] * len(rows))
        self.assertEqual({row["to"][0] for row in envoyes["info"]}, {dest, "client-fictif@example.test"})
        self.assertEqual({row["to"][0] for row in envoyes["contact"]}, {dest})
        self.assertFalse({row["id"] for row in envoyes["info"]} & {row["id"] for row in envoyes["contact"]})

        # 5. Archiver = qualifier le contact, jamais retirer un message d'une boîte.
        self.call("contactsCreate", email=dest)
        self.assertEqual(self.call("contactsUpdate", email=dest, status="archived", category="general"), {"ok": True})
        self.assertEqual(self._sent_rows("info")[0]["from"], addresses["info"])
        self.assertIn(dest, {r["email"] for r in self.call("contactsList", state="archived")["data"]})

    @patch("mail_bridge.Relay")
    def test_sender_display_name_preserves_each_smtp_envelope(self, mock):
        relay = mock.return_value.__enter__.return_value
        relay.connect.return_value = (220, b"Ready")
        relay.queue = "ABC"
        for account in ("info", "contact"):
            with self.subTest(account=account):
                relay.send_message.reset_mock()
                self.call("send", account=account, to="test@example.com", subject="Bonjour",
                          body="Message", nonce=str(mail.uuid.uuid4()))
                relay.send_message.assert_called_once()
                call = relay.send_message.call_args
                address = account + mail.DOMAIN
                expected = f"From: SEMEL Savunma <{address}>".encode("ascii")
                wire = call.args[0].as_bytes(policy=mail.policy.SMTP)
                self.assertIn(expected, wire.split(b"\r\n"))
                header = mail.BytesHeaderParser(policy=mail.policy.default).parsebytes(wire)["From"]
                self.assertEqual(len(header.addresses), 1)
                self.assertEqual(header.addresses[0].display_name, "SEMEL Savunma")
                self.assertEqual(header.addresses[0].addr_spec, address)
                # With no explicit Reply-To a mail client replies to From.
                self.assertIsNone(call.args[0].get("Reply-To"))
                self.assertEqual(call.args[0]["To"].addresses[0].addr_spec, "test@example.com")
                self.assertEqual(call.kwargs, {"from_addr": address, "to_addrs": ["test@example.com"]})

    @patch.object(mail.Relay, "_get_socket")
    def test_smtp_conversation_and_queue_tracking(self, connect):
        sock = connect.return_value
        sock.makefile.return_value = io.BytesIO(
            b"220 ready\r\n250 hello\r\n250 sender\r\n250 recipient\r\n"
            b"354 data\r\n250 2.0.0 Ok: queued as ABC123\r\n221 bye\r\n")
        self.call("send", account="contact", to="test@example.com", subject="Bonjour",
                  body="Réponse", nonce=str(mail.uuid.uuid4()), messageId="<thread@example.com>")
        wire = b"".join(c.args[0] for c in sock.sendall.call_args_list)
        self.assertIn(b"From: SEMEL Savunma <contact@semelsavunma.com.tr>\r\n", wire)
        self.assertIn(b"In-Reply-To: <thread@example.com>", wire)
        self.assertEqual(self.db.execute("select queue from sent").fetchone()[0], "ABC123")


if __name__ == "__main__":
    unittest.main()
