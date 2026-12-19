import tempfile
import io
import unittest
from pathlib import Path
from unittest.mock import patch
import mail_bridge as mail


class MailTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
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

    @patch.object(mail.Relay, "_get_socket")
    def test_smtp_conversation_and_queue_tracking(self, connect):
        sock = connect.return_value
        sock.makefile.return_value = io.BytesIO(
            b"220 ready\r\n250 hello\r\n250 sender\r\n250 recipient\r\n"
            b"354 data\r\n250 2.0.0 Ok: queued as ABC123\r\n221 bye\r\n")
        self.call("send", account="contact", to="test@example.com", subject="Bonjour",
                  body="Réponse", nonce=str(mail.uuid.uuid4()), messageId="<thread@example.com>")
        wire = b"".join(c.args[0] for c in sock.sendall.call_args_list)
        self.assertIn(b"From: contact@semelsavunma.com.tr", wire)
        self.assertIn(b"In-Reply-To: <thread@example.com>", wire)
        self.assertEqual(self.db.execute("select queue from sent").fetchone()[0], "ABC123")


if __name__ == "__main__":
    unittest.main()

