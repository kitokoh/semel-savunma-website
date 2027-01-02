"""Offline exercise only. No environment credentials or real mail volumes."""
from contextlib import closing
import base64
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import tempfile
from unittest.mock import patch

import mail_bridge as mail
from mail_recovery import check_package, stage_package, require
from test_mail_restore_ar import UTF8_ATTACHMENT_FILE, UTF8_ATTACHMENT_BYTES, NO_ATTACHMENT_FILE


def restic(work, *args, reject=False):
    env = {"HOME": str(work), "TMPDIR": str(work), "PATH": "/usr/bin:/bin",
           "RESTIC_PASSWORD_FILE": str(work / "pw"), "GOMAXPROCS": "2"}
    result = subprocess.run(
        ["/usr/bin/restic", "--no-cache", "-r", str(work / "vault"), *args],
        env=env, cwd=work, capture_output=True, timeout=120, stdin=subprocess.DEVNULL,
    )
    require((result.returncode != 0) == reject)
    return result.stdout


def exercise(work):
    maildir, state = work / "input", work / "state"
    for account in ("info", "contact"):
        for folder in ("new", "cur", "tmp"):
            (maildir / account / folder).mkdir(parents=True)
    fixture = "cur/receipt:2,S"
    (maildir / "info" / fixture).write_bytes(UTF8_ATTACHMENT_FILE.encode())
    (maildir / "contact" / fixture).write_bytes(NO_ATTACHMENT_FILE.encode())
    state.mkdir()
    with patch.object(mail, "STATE", state), closing(mail.database()) as db:
        require(db.execute("pragma journal_mode=wal").fetchone()[0] == "wal")
        db.execute("pragma wal_autocheckpoint=0")
        with db:
            db.execute("insert into sent(id,account,subject) values('out','info','fixture')")
            db.execute("insert into sent_attachments values('out',0,'demo.txt','text/plain',?)",
                       (b"sent bytes",))
            db.execute("insert into address_book(email,first_seen) values('demo@example.test',1)")
        require((state / "sent.sqlite3-wal").stat().st_size > 0)
        stage_package(maildir, state, work / "package")
        try:
            stage_package(maildir, state, work / "package")
        except FileExistsError:
            pass
        else:
            raise RuntimeError("existing package was replaced")

    key = secrets.token_hex(32)
    password = work / "pw"
    password.write_text(key)
    restic(work, "init")
    restic(work, "backup", "package")
    password.write_text(secrets.token_hex(32))
    restic(work, "snapshots", reject=True)
    password.write_text(key)
    snapshots = json.loads(restic(work, "snapshots", "--json"))
    require(len(snapshots) == 1 and re.fullmatch("[0-9a-f]{64}", snapshots[0]["id"]))
    restic(work, "restore", snapshots[0]["id"], "--verify", "--target", str(work / "restored"))
    restored = work / "restored/package"
    require((restored / "manifest.json").read_bytes() == (work / "package/manifest.json").read_bytes())
    check_package(restored)
    with patch.multiple(mail, MAIL=restored / "mail", STATE=restored, LOGS=[]), closing(mail.database()) as db:
        require(db.execute("select account,subject from sent").fetchall() == [("info", "fixture")])
        require(db.execute("select content from sent_attachments").fetchone()[0] == b"sent bytes")
        require(db.execute("select count(*) from address_book where email='demo@example.test'").fetchone()[0] == 1)
        for account, subject in (("info", "Devis fictif UTF-8"), ("contact", "Courrier fictif sans pièce")):
            query = {"account": account, "folder": "inbox"}
            rows = mail.handle(db, dict(query, action="list"))["data"]
            require(len(rows) == 1 and rows[0]["subject"] == subject)
            if account == "info":
                data = mail.handle(db, dict(query, action="downloadAttachment", id=rows[0]["id"], index=0))
                require(base64.b64decode(data["base64"]) == UTF8_ATTACHMENT_BYTES)

    # Operate on the disposable rehearsal only, never on the original backup.
    target = work / "package/mail/info" / fixture
    target.write_bytes(b"incomplete")
    try:
        check_package(work / "package")
    except ValueError:
        pass
    else:
        raise RuntimeError("alteration not detected")
    print("MAIL_RECOVERY_FIXTURE_OK")


if __name__ == "__main__":
    require(os.geteuid() != 0 and os.listdir("/sys/class/net") == ["lo"])
    os.umask(0o077)
    with tempfile.TemporaryDirectory(dir="/tmp") as directory:
        exercise(Path(directory))
