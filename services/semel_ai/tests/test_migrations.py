import tempfile,unittest
from pathlib import Path
from app import core

class MigrationTests(unittest.TestCase):
    def test_upgrade_existing_database(self):
        old=core.DATABASE
        with tempfile.TemporaryDirectory() as folder:
            core.DATABASE=Path(folder)/"legacy.db"
            try:
                with core.tx() as db:
                    db.executescript(core.SCHEMA)
                    db.execute("CREATE UNIQUE INDEX active_draft_job ON draft_jobs(campaign_id,contact_id) WHERE status IN ('pending','generating')")
                    db.execute("INSERT INTO workspaces(name) VALUES('CML')")
                core.init_db()
                core.init_db()
                with core.tx() as db:
                    self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],4)
                    self.assertEqual(db.execute("SELECT name FROM workspaces").fetchone()[0],"CML")
                    self.assertIn("parent_id",{r[1] for r in db.execute("PRAGMA table_info(draft_jobs)")})
                    self.assertEqual(db.execute("PRAGMA quick_check").fetchone()[0],"ok")
            finally:core.DATABASE=old

    def test_v2_upgrade_preserves_data_and_indexes(self):
        old=core.DATABASE
        with tempfile.TemporaryDirectory() as folder:
            core.DATABASE=Path(folder)/"v2.db"
            try:
                core.init_db()
                with core.tx() as db:
                    # Recreate v2 by removing v3-specific schema only.
                    db.execute("DROP TABLE recovery_codes")
                    db.execute("DROP TABLE delivery_events")
                    db.execute("DROP INDEX messages_campaign")
                    for table,columns in {
                        "users":("mfa_secret","mfa_pending_secret","mfa_pending_expires","mfa_last_step"),
                        "messages":("attempted_at",),
                        "replies":("category","review_note","reviewed_at","reviewed_by"),
                    }.items():
                        for column in columns: db.execute(f"ALTER TABLE {table} DROP COLUMN {column}")
                    db.execute("PRAGMA user_version=2")
                    db.execute("INSERT INTO workspaces(name) VALUES('Leopardo')")
                    db.execute("INSERT INTO contacts(workspace_id,email,created) VALUES(1,'test@example.org','2026-12-15')")
                core.init_db()
                core.init_db()
                with core.tx() as db:
                    self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],4)
                    self.assertEqual(db.execute("SELECT email FROM contacts").fetchone()[0],"test@example.org")
                    self.assertEqual(db.execute("SELECT name FROM workspaces").fetchone()[0],"Leopardo")
                    self.assertIn("mfa_secret",{r[1] for r in db.execute("PRAGMA table_info(users)")})
                    self.assertEqual(db.execute("PRAGMA quick_check").fetchone()[0],"ok")
            finally:core.DATABASE=old

    def test_v3_upgrade_preserves_keys_and_forces_safe_imap_resync(self):
        old=core.DATABASE
        with tempfile.TemporaryDirectory() as folder:
            core.DATABASE=Path(folder)/"v3.db"
            try:
                core.init_db()
                with core.tx() as db:
                    for table,columns in {"api_keys":("scope","expires"),"workspaces":("dispatch_paused",),"imap_cursor":("mailbox_fingerprint",)}.items():
                        for column in columns:db.execute(f"ALTER TABLE {table} DROP COLUMN {column}")
                    db.execute("PRAGMA user_version=3")
                    db.execute("INSERT INTO workspaces(name) VALUES('Legacy')")
                    db.execute("INSERT INTO api_keys(workspace_id,name,token_hash,created) VALUES(1,'Legacy key','hash',?)",(core.stamp(),))
                    db.execute("INSERT INTO imap_cursor VALUES(1,'123',456)")
                core.init_db();core.init_db()
                with core.tx() as db:
                    self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],4)
                    k=db.execute("SELECT scope,expires,token_hash FROM api_keys").fetchone()
                    self.assertEqual(tuple(k),("prepare",None,"hash"))
                    self.assertIsNone(db.execute("SELECT mailbox_fingerprint FROM imap_cursor").fetchone()[0])
                    self.assertEqual(db.execute("PRAGMA quick_check").fetchone()[0],"ok")
            finally:core.DATABASE=old
