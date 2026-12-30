#!/usr/bin/env python3
"""Read-only independent check of SEMEL backup *snapshot metadata*.

No upload, restore, lock, pruning, data inspection or provider activation.
A matched snapshot pair is NOT evidence that the contents are restorable.
"""
import argparse
import datetime as dt
import json
import re
import subprocess
import sys

UTC = dt.timezone.utc
STAGING = "/opt/semel/backup"
RUN_TAG = re.compile(r"semel-[0-9]{8}T[0-9]{6}Z")
ID = re.compile(r"[0-9a-f]{64}")
FRESH_SECONDS = 36 * 3600
RETENTION_DAYS = 30
RUN_DIR = re.compile(r"run\.[A-Za-z0-9]{8}")


def restic_json(repo, *args):
    result = subprocess.run(
        ["restic", "--no-lock", "--no-cache", "-r", repo, *args],
        stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL, check=True, timeout=45,
    )
    return json.loads(result.stdout)


def repository_id(config):
    if not (isinstance(config, dict) and type(config.get("version")) is int
            and config["version"] in (1, 2) and isinstance(config.get("id"), str)
            and ID.fullmatch(config["id"])):
        raise ValueError("repository metadata invalid")
    return config["id"]


def tag_date(tag):
    if not isinstance(tag, str) or not RUN_TAG.fullmatch(tag):
        raise ValueError("run tag invalid")
    return dt.datetime.strptime(tag, "semel-%Y%m%dT%H%M%SZ").replace(tzinfo=UTC)


def read_candidates(snapshots, dataset, now, staging_root=STAGING):
    if not isinstance(snapshots, list) or dataset not in ("database", "media"):
        raise ValueError("snapshot metadata invalid")
    pattern = re.compile(re.escape(staging_root) + r"/(run\.[A-Za-z0-9]{8})/" + dataset)
    candidates = {}
    for row in snapshots:
        if not isinstance(row, dict):
            raise ValueError("invalid snapshot record")
        if row.get("hostname") != "semel-production":
            continue
        tags = row.get("tags")
        if not isinstance(tags, list) or any(not isinstance(t, str) for t in tags):
            raise ValueError("invalid snapshot tags")
        semel_tags = [t for t in tags if t.startswith("semel-")]
        if not semel_tags:
            # The retention command targets the semel-production host only.
            # Unknown snapshots for that host must never be pruned by this runner.
            raise ValueError("unknown snapshot tag for SEMEL backup host")
        if len(tags) != 1 or len(semel_tags) != 1:
            raise ValueError("ambiguous snapshot tag")
        tag = semel_tags[0]
        since = tag_date(tag)
        paths = row.get("paths")
        if not (isinstance(paths, list) and len(paths) == 1
                and isinstance(paths[0], str) and (match := pattern.fullmatch(paths[0]))):
            raise ValueError("unexpected snapshot path")
        if tag in candidates:
            raise ValueError("duplicate snapshot tag")
        if not isinstance(row.get("id"), str) or not ID.fullmatch(row["id"]):
            raise ValueError("snapshot ID invalid")
        # Older restic versions omit the summary. Explicitly empty or
        # malformed totals must never qualify a snapshot for retention.
        if "summary" in row:
            summary = row["summary"]
            if not isinstance(summary, dict):
                raise ValueError("invalid snapshot summary")
            for key in ("total_files_processed", "total_bytes_processed"):
                if key in summary and (type(summary[key]) is not int or summary[key] <= 0):
                    raise ValueError("empty or invalid snapshot")
        observed = dt.datetime.fromisoformat(row["time"].replace("Z", "+00:00"))
        if (observed.tzinfo is None or since > now or observed > now
                or not since <= observed <= since + dt.timedelta(hours=2)):
            raise ValueError("unexpected snapshot timestamp")
        candidates[tag] = (since, match.group(1))
    return candidates


def summarize(database, media, now, staging_root=STAGING, expected_tag=None, expected_run=None):
    if (expected_tag is None) != (expected_run is None):
        raise ValueError("incomplete expected pair")
    if expected_tag is not None:
        tag_date(expected_tag)
        if not isinstance(expected_run, str) or not RUN_DIR.fullmatch(expected_run):
            raise ValueError("invalid expected staging directory")
    first = read_candidates(database, "database", now, staging_root)
    second = read_candidates(media, "media", now, staging_root)
    common = {tag for tag in first.keys() & second.keys() if first[tag] == second[tag]}
    mismatched = (first.keys() & second.keys()) - common
    # Same tag with another staging directory is conflicting, not a pair.
    if mismatched:
        raise ValueError("staging mismatch")
    tags = first.keys() | second.keys()
    # Calendar-day coverage is an observation, not proof of uninterrupted
    # retention or restorable contents, especially during the first month.
    cutoff = now.date() - dt.timedelta(days=RETENTION_DAYS - 1)
    pair_days = {first[t][0].date() for t in common if first[t][0].date() >= cutoff}
    expected_pair = (None if expected_tag is None else
                     expected_tag in common and expected_tag == max(common)
                     and first[expected_tag][1] == expected_run)
    result = {"scope": "snapshot_metadata_only", "state": "missing",
              "last_pair_utc": None, "age_seconds": None,
              "newer_unpaired": bool(tags), "expected_pair": expected_pair,
              "paired_utc_days_last_30": len(pair_days), "target_utc_days": RETENTION_DAYS}
    if not common:
        return result
    latest = max(common)
    date = tag_date(latest)
    age = int((now - date).total_seconds())
    newer = any(tag > latest for tag in tags if tag not in common)
    result.update(
        state="stale" if age >= FRESH_SECONDS else "partial" if newer else "fresh",
        last_pair_utc=date.isoformat().replace("+00:00", "Z"),
        age_seconds=age, newer_unpaired=newer,
    )
    return result


def inspect(database_repo, media_repo, query=restic_json, expected_tag=None, expected_run=None):
    # Do not accidentally combine a B2 database with a mirror's media.
    if (not database_repo.endswith("/database") or not media_repo.endswith("/media")
            or database_repo.removesuffix("/database") != media_repo.removesuffix("/media")):
        raise ValueError("repository pair mismatch")
    first_id = repository_id(query(database_repo, "cat", "config"))
    second_id = repository_id(query(media_repo, "cat", "config"))
    if first_id == second_id:
        raise ValueError("same repository")
    first = query(database_repo, "snapshots", "--json")
    second = query(media_repo, "snapshots", "--json")
    return summarize(first, second, dt.datetime.now(UTC),
                     expected_tag=expected_tag, expected_run=expected_run)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-repo", required=True)
    parser.add_argument("--media-repo", required=True)
    parser.add_argument("--expected-tag")
    parser.add_argument("--expected-run")
    args = parser.parse_args()
    try:
        result = inspect(args.database_repo, args.media_repo,
                         expected_tag=args.expected_tag, expected_run=args.expected_run)
    except (OSError, subprocess.SubprocessError, ValueError, TypeError, KeyError,
            AttributeError, OverflowError):
        # Provider diagnostics, repository names, IDs and paths remain private.
        result = {"scope": "snapshot_metadata_only", "state": "unavailable",
                  "last_pair_utc": None, "age_seconds": None, "newer_unpaired": None,
                  "expected_pair": None, "paired_utc_days_last_30": None,
                  "target_utc_days": RETENTION_DAYS}
    print(json.dumps(result, separators=(",", ":")))
    if args.expected_tag is not None and result["expected_pair"] is not True:
        return 1 if result["state"] == "unavailable" else 2
    return {"fresh": 0, "unavailable": 1}.get(result["state"], 2)


if __name__ == "__main__":
    sys.exit(main())
