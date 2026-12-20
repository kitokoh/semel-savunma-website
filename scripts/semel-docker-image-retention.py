#!/usr/bin/env python3
"""Offline policy simulator. Reads JSON only; never invokes Docker or mutates files."""
import argparse
from collections import Counter
from dataclasses import dataclass
from hashlib import sha256
import hmac
import json
import re
import sys

APP_ORIGIN = "https://semelsavunma.com.tr"
MIN_DOCKER_FREE_MIB = 5120
MAX_INPUT_BYTES = 4_194_304
MAX_LEDGER = 4096
REVISION = re.compile(r"[0-9a-f]{40}")
IMAGE_ID = re.compile(r"sha256:[0-9a-f]{64}")
HASH = re.compile(r"[0-9a-f]{64}")


class InvalidFixture(Exception):
    """A malformed fixture must never produce an apply candidate."""


def exact(obj, *keys):
    if type(obj) is not dict or set(obj) != set(keys):
        raise InvalidFixture()


def matched(value, regex):
    if type(value) is not str or not regex.fullmatch(value):
        raise InvalidFixture()
    return value


def bit(value):
    if type(value) is not bool:
        raise InvalidFixture()
    return value


def integer(value, *, maximum=10**15):
    if type(value) is not int or value < 0 or value > maximum:
        raise InvalidFixture()
    return value


def text(value, size=256):
    if type(value) is not str or not 1 <= len(value) <= size or not value.isascii() or not value.isprintable():
        raise InvalidFixture()
    return value


def items(value, maximum):
    if type(value) is not list or len(value) > maximum:
        raise InvalidFixture()
    return value


def refs(value):
    return {matched(item, IMAGE_ID) for item in items(value, 30_000)}


def tag(role, revision):
    return "semel-" + role + ":rev-" + revision


@dataclass(frozen=True)
class Image:
    id: str
    tags: tuple
    digests: tuple
    project: str | None
    role: str | None
    revision: str | None
    platform: str
    shape: str

    def matches(self, role, release, *, sole_tag=False):
        expected = tag(role, release)
        provenance = self.project == "semel" and self.role == role and self.revision == release
        manifest = self.platform == "linux/amd64" and self.shape == "single"
        if not (provenance and manifest and expected in self.tags):
            return False
        # Additional aliases, digest references or non-single manifests are never eligible.
        return not sole_tag or (self.tags == (expected,) and not self.digests)


@dataclass(frozen=True)
class Record:
    revision: str
    app: str
    migrate: str


@dataclass(frozen=True)
class Inventory:
    engine: str
    images: dict
    containers: frozenset
    parked: frozenset
    active: str
    active_image: str
    complete: bool


def inventory_from(raw):
    exact(raw, "engine", "complete", "images", "allContainerImageIds",
          "parkedImageIds", "active", "activeAppImage")
    exact(raw["complete"], "images", "allContainers", "allParkedReferences")
    complete = all(tuple(bit(v) for v in raw["complete"].values()))
    image_index = {}
    aliases = set()
    for row in items(raw["images"], 30_000):
        exact(row, "id", "tags", "digests", "project", "role", "revision", "platform", "shape")
        identity = matched(row["id"], IMAGE_ID)
        tags = tuple(text(v) for v in items(row["tags"], 128))
        digests = tuple(text(v) for v in items(row["digests"], 128))
        if identity in image_index or len(set(tags)) != len(tags) or set(tags) & aliases:
            raise InvalidFixture()
        if any(v in ("<none>", "<none>:<none>") for v in tags):
            raise InvalidFixture()  # a dangling image must be represented as tags: []
        aliases.update(tags)
        labels = []
        for name in ("project", "role", "revision"):
            val = row[name]
            labels.append(text(val, 128) if val is not None else None)
        image_index[identity] = Image(identity, tags, digests, *labels,
                                      text(row["platform"], 32), text(row["shape"], 24))
    return Inventory(
        matched(raw["engine"], HASH), image_index,
        frozenset(refs(raw["allContainerImageIds"])), frozenset(refs(raw["parkedImageIds"])),
        matched(raw["active"], REVISION), matched(raw["activeAppImage"], IMAGE_ID), complete,
    )


def ledger_from(raw):
    exact(raw, "engine", "records")
    engine = matched(raw["engine"], HASH)
    records, known = [], set()
    for item in items(raw["records"], MAX_LEDGER):
        exact(item, "revision", "app", "migrate")
        record = Record(matched(item["revision"], REVISION), matched(item["app"], IMAGE_ID),
                        matched(item["migrate"], IMAGE_ID))
        if record.app == record.migrate or record.revision in known:
            raise InvalidFixture()
        records.append(record)
        known.add(record.revision)
    return engine, records


def pair_matches(inv, record, *, sole_tag=False):
    return all(
        identity in inv.images and inv.images[identity].matches(role, record.revision, sole_tag=sole_tag)
        for role, identity in (("app", record.app), ("migrate", record.migrate))
    )


def verified_record(proof, inventory):
    """Validate runner-provided, normalized post-deploy evidence before a ledger entry."""
    exact(proof, "release", "origin", "healthRevision", "dbOk", "migrationsConfirmed",
          "sourceArchiveVerified", "requiredArtifactsVerified", "app", "migrate")
    release = matched(proof["release"], REVISION)
    health_revision = matched(proof["healthRevision"], REVISION)
    checks = [bit(proof[key]) for key in ("dbOk", "migrationsConfirmed",
                                         "sourceArchiveVerified", "requiredArtifactsVerified")]
    record = Record(release, matched(proof["app"], IMAGE_ID), matched(proof["migrate"], IMAGE_ID))
    if (
        proof["origin"] != APP_ORIGIN or not all(checks)
        or not inventory.complete or inventory.active != release or health_revision != release
        or record.app == record.migrate or record.app != inventory.active_image
        or record.app not in inventory.containers or not pair_matches(inventory, record)
    ):
        raise InvalidFixture()
    return record


def proposed_ledger(raw, inventory, proof):
    engine, records = ledger_from(raw)
    if engine != inventory.engine:
        raise InvalidFixture()
    new = verified_record(proof, inventory)
    preceding = next((record for record in records if record.revision == new.revision), None)
    if preceding is not None and preceding != new:
        # Do not overwrite or backfill release web-image identity.
        raise InvalidFixture()
    remaining = [record for record in records if record.revision != new.revision]
    if len(remaining) >= MAX_LEDGER:
        raise InvalidFixture()
    return {
        "engine": engine,
        "records": [{"revision": r.revision, "app": r.app, "migrate": r.migrate}
                    for r in remaining + [new]],
    }


def digest(data):
    return sha256(json.dumps(data, sort_keys=True, separators=(",", ":")).encode("ascii")).hexdigest()


def plan(raw_ledger, inventory):
    engine, records = ledger_from(raw_ledger)
    if engine != inventory.engine or not inventory.complete:
        return {"status": "HOLD_INCOMPLETE"}
    if not inventory.containers:
        return {"status": "HOLD_INCOMPLETE"}
    pinned = frozenset.union(inventory.containers, inventory.parked)
    if not pinned.issubset(inventory.images):
        return {"status": "HOLD_INCOMPLETE"}
    active = next((r for r in records if r.revision == inventory.active), None)
    if active is None or active.app != inventory.active_image or active.app not in inventory.containers:
        return {"status": "HOLD_ACTIVE_NOT_VERIFIED"}
    rolls = [r for r in reversed(records) if r != active][:2]
    if len(rolls) != 2 or not all(pair_matches(inventory, r) for r in [active, *rolls]):
        return {"status": "HOLD_ROLLBACK_NOT_VERIFIED"}
    keep = {r.revision for r in [active, *rolls]}
    occurrences = Counter(identity for record in records for identity in (record.app, record.migrate))
    for record in records:
        if record.revision in keep:
            continue
        pair = (record.app, record.migrate)
        if any(identity in pinned or occurrences[identity] != 1 for identity in pair):
            continue
        if not pair_matches(inventory, record, sole_tag=True):
            continue
        # At most one obsolete pair per run. No byte estimate: layers are shared.
        candidate = {"revision": record.revision, "ids": list(pair)}
        approval = digest({"version": 1, "engine": engine, "active": active.revision,
                           "ledger": raw_ledger, "keep": sorted(keep), "candidate": candidate})
        return {"status": "DRY_RUN_CANDIDATE", "approvalDigest": approval, "candidate": candidate}
    return {"status": "DRY_RUN_NO_ELIGIBLE_PAIR"}


def simulated_exact_id_approval(raw_ledger, latest_inventory, *, approval_digest, expected_id,
                                explicitly_enabled, shared_lock_held):
    """Exercise the future revalidation contract; this only returns a fixed status."""
    if explicitly_enabled is not True or shared_lock_held is not True:
        return "SIMULATION_HOLD"
    matched(approval_digest, HASH)
    matched(expected_id, IMAGE_ID)
    latest = plan(raw_ledger, latest_inventory)
    if (latest["status"] != "DRY_RUN_CANDIDATE"
            or not hmac.compare_digest(latest["approvalDigest"], approval_digest)
            or expected_id not in latest["candidate"]["ids"]):
        return "SIMULATION_HOLD"
    return "SIMULATION_EXACT_ID_ELIGIBLE"


def preflight(sample):
    """Read already-normalized facts. No file/daemon query, even when called from CLI."""
    exact(sample, "architecture", "dockerFilesystemVerified", "availableMiB", "availableInodes")
    architecture = text(sample["architecture"], 32)
    verified = bit(sample["dockerFilesystemVerified"])
    available = integer(sample["availableMiB"])
    inodes = integer(sample["availableInodes"])
    if architecture != "x86_64":
        return "PREFLIGHT_UNEXPECTED_ARCH"
    if not verified:
        return "PREFLIGHT_FILESYSTEM_UNVERIFIED"
    if available < MIN_DOCKER_FREE_MIB:
        return "PREFLIGHT_DOCKER_SPACE_BELOW_FLOOR"
    if inodes == 0:
        return "PREFLIGHT_DOCKER_NO_FREE_INODES"
    return "PREFLIGHT_READY"


def dedupe_json(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise InvalidFixture()
        obj[key] = value
    return obj


def main(argv=None):
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("mode", choices=("preflight", "plan", "propose-record", "simulate-approval"))
    args.add_argument("--local-details", action="store_true",
                      help="print details in an isolated workspace only; never use in public workflow logs")
    cfg = args.parse_args(argv)
    try:
        raw = sys.stdin.buffer.read(MAX_INPUT_BYTES + 1)
        if len(raw) > MAX_INPUT_BYTES:
            raise InvalidFixture()
        payload = json.loads(raw, object_pairs_hook=dedupe_json)
        if cfg.mode == "preflight":
            status = preflight(payload)
            print(status)
            return 0 if status == "PREFLIGHT_READY" else 1
        if cfg.mode == "plan":
            exact(payload, "ledger", "inventory")
            result = plan(payload["ledger"], inventory_from(payload["inventory"]))
            print(json.dumps(result) if cfg.local_details else result["status"])
            return 1 if result["status"].startswith("HOLD_") else 0
        if cfg.mode == "propose-record":
            exact(payload, "ledger", "inventory", "proof")
            result = proposed_ledger(payload["ledger"], inventory_from(payload["inventory"]), payload["proof"])
            print(json.dumps(result) if cfg.local_details else "PROVENANCE_SIMULATION_OK")
            return 0
        exact(payload, "ledger", "inventory", "approvalDigest", "expectedId", "explicitlyEnabled", "sharedLockHeld")
        status = simulated_exact_id_approval(
            payload["ledger"], inventory_from(payload["inventory"]),
            approval_digest=payload["approvalDigest"], expected_id=payload["expectedId"],
            explicitly_enabled=bit(payload["explicitlyEnabled"]), shared_lock_held=bit(payload["sharedLockHeld"]),
        )
        print(status)
        return 0 if status == "SIMULATION_EXACT_ID_ELIGIBLE" else 1
    except (InvalidFixture, ValueError, TypeError, OverflowError, RecursionError):
        print("HOLD_INVALID_FIXTURE")
        return 1


if __name__ == "__main__":
    sys.exit(main())
