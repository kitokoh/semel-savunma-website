"""Operations safeguards, tested without external systems."""
import os,tempfile,unittest,stat,sqlite3
from pathlib import Path
from unittest.mock import patch,MagicMock
from app import core,worker
from scripts.backup import backup

class OperationsTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.old=core.DATABASE;core.DATABASE=Path(self.tmp.name)/"test.db";core.init_db()
        with core.tx() as conn:
            self.w=conn.execute("INSERT INTO workspaces(name,sender_name,sender_email,signature) VALUES('CML','CML','sender@example.invalid','Signature')").lastrowid
            conn.execute("INSERT INTO contacts(workspace_id,email,verified,created) VALUES(?,'contact@example.invalid',1,?)",(self.w,core.stamp()))
        self.cfg={"live_enabled":True,"email":"sender@example.invalid","imap_host":"localhost","imap_user":"new-account","imap_password":"fixture"}
    def tearDown(self):
        core.DATABASE=self.old;self.tmp.cleanup()
    def test_imap_account_change_rescans_low_uid(self):
        with core.tx() as conn:
            conn.execute("INSERT INTO imap_cursor(workspace_id,uidvalidity,last_uid,mailbox_fingerprint) VALUES(?,?,?,?)",(self.w,"123",500,core.mailbox_fingerprint({**self.cfg,"imap_user":"old-account"})))
        imap=MagicMock()
        imap.__enter__.return_value=imap
        imap.select.return_value=("OK",[])
        imap.response.return_value=("OK",[b"123"])
        def uid(action,*args):
            if action=="search":
                self.assertEqual(args[-1],"1:*")
                return "OK",[b"1"]
            return "OK",[(b"1",b"From: contact@example.invalid\r\nSubject: STOP\r\nMessage-ID: <reply@example.invalid>\r\n\r\nSTOP")]
        imap.uid.side_effect=uid
        with patch("app.worker.imaplib.IMAP4_SSL",return_value=imap):
            self.assertTrue(worker.sync_inbox(self.w,self.cfg))
        with core.tx() as conn:
            self.assertTrue(core.is_suppressed(conn,self.w,"contact@example.invalid"))
            cur=conn.execute("SELECT * FROM imap_cursor WHERE workspace_id=?",(self.w,)).fetchone()
            self.assertEqual(cur["last_uid"],1)
            self.assertEqual(cur["mailbox_fingerprint"],core.mailbox_fingerprint(self.cfg))
    def test_shared_live_mailbox_blocks_network(self):
        duplicate={**self.cfg,"email":"different@example.invalid"}
        self.assertTrue(core.mailbox_conflict(self.w,self.cfg,{str(self.w):self.cfg,"999":duplicate}))
        self.assertFalse(core.mailbox_conflict(self.w,self.cfg,{"999":{**duplicate,"live_enabled":False}}))
        with patch.dict(os.environ,{"SEND_MODE":"live"}),patch("app.worker.mailbox",return_value=self.cfg),patch("app.core.mailbox_config",return_value={"999":duplicate}),patch("app.worker.sync_inbox") as imap,patch("app.worker.send_smtp") as smtp:
            worker.process_workspace(self.w);imap.assert_not_called();smtp.assert_not_called()
    def test_verified_backup_is_private_and_refuses_overwrite(self):
        destination=Path(self.tmp.name)/"backup.db"
        backup(core.DATABASE,destination)
        self.assertEqual(stat.S_IMODE(destination.stat().st_mode),0o600)
        with sqlite3.connect(destination) as db:
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0],"ok")
            self.assertEqual(db.execute("SELECT name FROM workspaces").fetchone()[0],"CML")
        original=destination.read_bytes()
        with self.assertRaises(ValueError):backup(core.DATABASE,destination)
        self.assertEqual(destination.read_bytes(),original)
        self.assertEqual(list(destination.parent.glob(".outreach-backup-*")),[])
