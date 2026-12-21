"""Gate migrations on the known production history without modifying the database."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys


def expected_rows(phase, count, folder):
    entries = json.loads((folder / "meta/_journal.json").read_text(encoding="utf-8"))["entries"]
    # Releases before 0060 used a non-monotonic journal. A VDS can have the
    # same migrations in a different order. Compare exact pairs, including
    # multiplicity, never id or max(created_at) alone.
    if (phase not in ("before", "after", "probe") or not 62 <= count <= len(entries)
            or (phase == "after" and count != len(entries))):
        raise ValueError("Unexpected number of migrations")
    expected = []
    for entry in entries[:count]:
        sql = (folder / (entry["tag"] + ".sql")).read_bytes()
        expected.append(f'{entry["when"]}|{sha256(sql).hexdigest()}')
    return expected


def verify(phase, rows, folder):
    expected = expected_rows(phase, len(rows), folder)
    if Counter(expected) != Counter(rows):
        raise ValueError("Migration history differs from release")


if __name__ == "__main__":
    records = sys.stdin.read().splitlines()
    try:
        folder = Path("drizzle/migrations")
        if sys.argv[1] == "probe":
            [report] = records
            count, digest, archive = report.split(":")
            expected = expected_rows("probe", int(count), folder)
            if sha256(("\n".join(sorted(expected)) + "\n").encode("ascii")).hexdigest() != digest:
                raise ValueError("Invalid digest")
            print(f"Production migration history verified: {len(expected)}")
            print("Pre-deploy gzip archive readable" if archive == "verified" else "Pre-deploy archive unconfirmed")
            sys.exit(0)
        verify(sys.argv[1], records, folder)
    except (ValueError, KeyError, OSError, IndexError):
        sys.exit("Migration history does not match the release. Stop and review the database.")
    print(f"Migration ledger verified ({sys.argv[1]}): {len(records)}")
