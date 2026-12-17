"""SQLite online backup. Publish only a checked, private backup; no overwrite."""
import argparse, sqlite3, os, tempfile
from contextlib import closing
from pathlib import Path

def backup(source,destination):
    source=Path(source).resolve()
    destination=Path(destination)
    if not source.is_file() or destination.exists() or destination.is_symlink():
        raise ValueError("Database must exist; backup destination must not exist.")
    destination.parent.mkdir(parents=True,exist_ok=True)
    # mkstemp creates the file mode 0600 from the beginning, not after writing.
    fd,tmp=tempfile.mkstemp(prefix=".outreach-backup-",dir=destination.parent)
    os.close(fd)
    try:
        with closing(sqlite3.connect(source.as_uri()+"?mode=ro",uri=True)) as src, closing(sqlite3.connect(tmp)) as dst:
            src.backup(dst)
            if dst.execute("PRAGMA integrity_check").fetchone()[0]!="ok":
                raise ValueError("Backup integrity check failed")
        with open(tmp,"rb") as saved:os.fsync(saved.fileno())
        # Link is atomic and refuses to replace an existing path; staging
        # and final destination are on the same filesystem.
        os.link(tmp,destination)
    finally:
        os.unlink(tmp)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("destination")
    args=parser.parse_args()
    try:backup(Path(os.getenv("DATABASE_PATH","data/outreach.db")),Path(args.destination))
    except (ValueError,OSError,sqlite3.Error) as exc:raise SystemExit("Backup not created: "+str(exc))
    print(args.destination)

if __name__=="__main__":main()
