"""Synthetic temporary Maildir only. Does not send or read any real mail."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from mail_test_support import mail, windows_fixture_flags


class InboxNoticeTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        windows_fixture_flags(self, mail, root)
        for key in ("MAIL", "STATE"):
            replacement = patch.object(mail, key, root)
            replacement.start()
            self.addCleanup(replacement.stop)
        for account in mail.ACCOUNTS:
            for folder in ("new", "cur"):
                (root / account / folder).mkdir(parents=True)
        self.db = mail.database()
        self.addCleanup(self.db.close)

    def deliver(self, account, name, modified=None):
        file = mail.MAIL / account / "new" / name
        file.write_bytes(b"From: synthetic@example.org\nSubject: Synthetic\n\nTest")
        if modified is not None:
            os.utime(file, ns=(modified, modified))
        return file

    def scan(self, account):
        scan = mail.InboxScan(self.db, account)
        try:
            for _ in range(100):
                if scan.slice(self.db, limit=2):
                    return
            self.fail("bounded scan did not finish")
        finally:
            scan.close()

    def signal(self):
        return mail.handle(self.db, {"action": "inboxNotices"})

    def test_signal_is_metadata_only_split_by_account_and_skips_older_files(self):
        started, = self.db.execute(
            "select started from mailbox_notice_state where account='info'"
        ).fetchone()
        self.deliver("info", "old", started - 10**9)
        self.deliver("info", "one")
        self.deliver("contact", "two")
        self.deliver("contact", "three")
        for account in mail.ACCOUNTS:
            self.scan(account)
        self.assertEqual(self.signal(), {"info": 1, "contact": 2, "generation": started // 10**6})

    def test_move_to_cur_and_duplicate_scan_do_not_create_another_notice(self):
        previous = self.signal()["generation"]
        item = self.deliver("info", "unique")
        self.scan("info")
        # Windows forbids the Maildir flag separator in filenames.
        name = "unique" if os.name == "nt" else "unique:2,S"
        item.rename(mail.MAIL / "info" / "cur" / name)
        self.scan("info")
        other = mail.database()
        try:
            self.assertEqual(mail.inbox_notices(other), {"info": 1, "contact": 0, "generation": previous})
        finally:
            other.close()

    def test_count_query_does_not_open_maildirs(self):
        with patch.object(mail, "files", side_effect=AssertionError("should not read messages")):
            self.assertEqual(self.signal()["info"], 0)


if __name__ == "__main__":
    unittest.main()
