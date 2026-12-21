"""Gate migrations on the known production history without modifying the database."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys


def verify(phase, rows, folder):
    entries = json.loads((folder / "meta/_journal.json").read_text(encoding="utf-8"))["entries"]
    # Releases before 0060 used a non-monotonic journal. A VDS can have the
    # same migrations in a different order. Compare exact pairs, including
    # multiplicity, never id or max(created_at) alone.
    if (phase not in ("before", "after") or not 62 <= len(rows) <= len(entries)
            or (phase == "after" and len(rows) != len(entries))):
        raise ValueError("Unexpected number of migrations")
    expected = []
    for entry in entries[:len(rows)]:
        sql = (folder / (entry["tag"] + ".sql")).read_bytes()
        expected.append(f'{entry["when"]}|{sha256(sql).hexdigest()}')
    if Counter(expected) != Counter(rows):
        raise ValueError("Migration history differs from release")


if __name__ == "__main__":
    records = sys.stdin.read().splitlines()
    try:
        verify(sys.argv[1], records, Path("drizzle/migrations"))
    except (ValueError, KeyError, OSError, IndexError):
        sys.exit("Migration history does not match the release. Stop and review the database.")
    print(f"Migration ledger verified ({sys.argv[1]}): {len(records)}")
