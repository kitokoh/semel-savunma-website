"""Gate migrations on the known production history without modifying the database."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys


# Two complete, reviewed sets of 62 timestamp + file receipts, never a list
# of independently interchangeable hashes. Both come from Git, not the DB.
PREFIX = 62
CANONICAL = "a1055c9b074f59bb83395553ec6b431bc95119dbfda0e9751b4de1dc5534e273"
VDS = "e584b137a30fa0c924e9c67622d0092055be488363376439d30ab45943430ead"


def digest(rows):
    return sha256(("\n".join(sorted(rows)) + "\n").encode("ascii")).hexdigest()


def expected_histories(phase, count, folder):
    entries = json.loads((folder / "meta/_journal.json").read_text(encoding="utf-8"))["entries"]
    # Releases before 0060 used a non-monotonic journal. A VDS can have the
    # same migrations in a different order. Compare exact pairs, including
    # multiplicity, never id or max(created_at) alone.
    if (phase not in ("before", "after", "probe") or not PREFIX <= count <= len(entries)
            or (phase == "after" and count != len(entries))):
        raise ValueError("Unexpected number of migrations")
    expected = []
    historical = []
    for position, entry in enumerate(entries[:count], 1):
        sql = (folder / (entry["tag"] + ".sql")).read_bytes()
        expected.append(f'{entry["when"]}|{sha256(sql).hexdigest()}')
        # The original Windows checkout used CRLF at these positions only.
        if position in (1, 2, 3, 4, 5, 28) or 7 <= position <= 18:
            sql = sql.replace(b"\n", b"\r\n")
        elif position in (59, 60) and sql.startswith(b"-- DATA-SAFETY-REVIEWED: "):
            # Restore the exact 0057/0058 Git blobs at 9f28cde before the
            # review annotations. No SQL or database receipt is rewritten.
            sql = sql.partition(b"\n")[2]
        historical.append(f'{entry["when"]}|{sha256(sql).hexdigest()}')
    if digest(expected[:PREFIX]) != CANONICAL:
        raise ValueError("Release prefix differs from reviewed SQL")
    yield expected
    if digest(historical[:PREFIX]) == VDS:
        yield historical


def verify(phase, rows, folder):
    actual = Counter(rows)
    if not any(Counter(candidate) == actual for candidate in expected_histories(phase, len(rows), folder)):
        raise ValueError("Migration history differs from release")


if __name__ == "__main__":
    records = sys.stdin.read().splitlines()
    try:
        folder = Path("drizzle/migrations")
        if sys.argv[1] == "probe":
            [report] = records
            count, measured, archive = report.split(":")
            if not any(digest(rows) == measured for rows in expected_histories("probe", int(count), folder)):
                raise ValueError("Invalid digest")
            print(f"Production migration history verified: {int(count)}")
            print("Pre-deploy gzip archive readable" if archive == "verified" else "Pre-deploy archive unconfirmed")
            sys.exit(0)
        verify(sys.argv[1], records, folder)
    except (ValueError, KeyError, OSError, IndexError):
        sys.exit("Migration history does not match the release. Stop and review the database.")
    print(f"Migration ledger verified ({sys.argv[1]}): {len(records)}")
