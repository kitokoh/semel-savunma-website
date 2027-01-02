"""Create/check a private recovery package from read-only, quiescent mail volumes.

No network, credentials, delivery, replacement or activation. Call from a
private temporary filesystem, then encrypt the entire package together.
"""
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import stat


def require(ok):
    if not ok:
        raise ValueError("mail recovery package rejected")


def inventory(root):
    """Fail on unreadable directories, symlinks, special files and hardlinks."""
    result = {}
    def visit(directory):
        with os.scandir(directory) as entries:
            for entry in entries:
                path = Path(entry.path)
                info = entry.stat(follow_symlinks=False)
                relative = path.relative_to(root).as_posix()
                if stat.S_ISDIR(info.st_mode):
                    result[relative] = "directory"
                    visit(path)
                    continue
                require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1)
                with path.open("rb") as stream:
                    result[relative] = hashlib.file_digest(stream, "sha256").hexdigest()
    require(root.is_dir() and not root.is_symlink())
    visit(root)
    return result


def check_db(db):
    db.execute("pragma trusted_schema=off")
    require(db.execute("pragma integrity_check").fetchall() == [("ok",)])
    require(not db.execute("pragma foreign_key_check").fetchone())
    tables = {r[0] for r in db.execute("select name from sqlite_master where type='table'")}
    require({"sent", "sent_attachments", "address_book"}.issubset(tables))


def check_package(root):
    root = Path(root)
    require(root.is_dir() and not root.is_symlink())
    require({p.name for p in root.iterdir()} == {"mail", "sent.sqlite3", "manifest.json"})
    dbfile, manifest = root / "sent.sqlite3", root / "manifest.json"
    for file in (dbfile, manifest):
        require(file.is_file() and not file.is_symlink() and file.stat().st_nlink == 1)
    data = json.loads(manifest.read_text(encoding="utf-8"))
    require(data["version"] == 1)
    with dbfile.open("rb") as stream:
        require(hashlib.file_digest(stream, "sha256").hexdigest() == data["state"])
    expected = data["mail"]
    require(inventory(root / "mail") == expected)
    for user in ("info", "contact"):
        for folder in ("new", "cur", "tmp"):
            require(expected.get(f"{user}/{folder}") == "directory")
    with closing(sqlite3.connect(dbfile.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        check_db(db)


def stage_package(mail, state, target):
    """Inputs are stable snapshots. A partial target is invalid and never reused."""
    mail, state, target = (Path(p).absolute() for p in (mail, state, target))
    require(all(path.resolve() == path for path in (mail, state, target)))
    require(mail.is_dir() and state.is_dir())
    require(not any(target.is_relative_to(p) for p in (mail, state)))
    require(stat.S_IMODE(target.parent.stat().st_mode) & 0o077 == 0)
    dbfile = state / "sent.sqlite3"
    require(dbfile.is_file() and dbfile.stat().st_nlink == 1)
    for suffix in ("", "-wal", "-shm", "-journal"):
        file = state / ("sent.sqlite3" + suffix)
        require(not file.is_symlink() and (not file.exists() or file.is_file()))
    original = inventory(mail)
    target.mkdir(mode=0o700, exist_ok=False)
    shutil.copytree(mail, target / "mail", symlinks=True)
    require(inventory(target / "mail") == original)
    dbcopy = target / "sent.sqlite3"
    # Online backup includes committed WAL frames, unlike copying the .sqlite3 file.
    with closing(sqlite3.connect(dbfile.as_uri() + "?mode=ro", uri=True)) as source, \
         closing(sqlite3.connect(dbcopy)) as backup:
        source.execute("pragma trusted_schema=off")
        source.backup(backup)
        require(backup.execute("pragma journal_mode=delete").fetchone()[0] == "delete")
        check_db(backup)
    dbcopy.chmod(0o600)
    require(inventory(mail) == original)
    with dbcopy.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    manifest = {"version": 1, "state": digest, "mail": original}
    (target / "manifest.json").write_text(json.dumps(manifest, sort_keys=True), encoding="utf-8")
    check_package(target)
