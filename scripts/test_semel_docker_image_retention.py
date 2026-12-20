"""All Docker inventory/verification evidence is synthetic; no Docker or VDS access."""
import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import unittest

SOURCE = Path(__file__).with_name("semel-docker-image-retention.py")
SPEC = importlib.util.spec_from_file_location("semel_image_retention", SOURCE)
M = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = M
SPEC.loader.exec_module(M)


def revision(n):
    return f"{n:040x}"


def image_id(n):
    return f"sha256:{n:064x}"


def record(n):
    return {"revision": revision(n), "app": image_id(n * 10 + 1),
            "migrate": image_id(n * 10 + 2)}


def image(r, role):
    return {"id": r[role], "tags": [M.tag(role, r["revision"])], "digests": [], "project": "semel",
            "role": role, "revision": r["revision"], "platform": "linux/amd64", "shape": "single"}


def external(n, tags, role="unknown"):
    return {"id": image_id(n), "tags": tags, "digests": [], "project": "foreign",
            "role": role, "revision": None, "platform": "linux/amd64", "shape": "single"}


def sample():
    releases = [record(n) for n in range(1, 6)]
    ledger = {"engine": "a" * 64, "records": releases}
    images = [image(r, role) for r in releases for role in ("app", "migrate")]
    images.extend([external(1000, ["leopardo-api:latest"]), external(1001, []),
                   external(1002, ["catalog-images:stable"]), external(1003, ["semel-app:latest"])])
    inventory = {
        "engine": ledger["engine"],
        "complete": {"images": True, "allContainers": True, "allParkedReferences": True},
        "active": releases[-1]["revision"],
        "activeAppImage": releases[-1]["app"],
        "images": images,
        "allContainerImageIds": [releases[-1]["app"], image_id(1000)],
        "parkedImageIds": [image_id(1002)],
    }
    return ledger, inventory


def planned(ledger, inventory):
    return M.plan(ledger, M.inventory_from(inventory))


def cmd(mode, value, *args):
    return subprocess.run([sys.executable, "-B", str(SOURCE), mode, *args],
                          input=json.dumps(value), capture_output=True, text=True, check=False)


class RetentionTests(unittest.TestCase):
    def test_candidate_is_the_oldest_exact_pair_not_referenced(self):
        ledger, inventory = sample()
        candidate = planned(ledger, inventory)
        self.assertEqual(candidate["status"], "DRY_RUN_CANDIDATE")
        self.assertEqual(candidate["candidate"],
                         {"revision": revision(1), "ids": [record(1)["app"], record(1)["migrate"]]})
        self.assertEqual(len(candidate["approvalDigest"]), 64)
        self.assertEqual(planned(copy.deepcopy(ledger), copy.deepcopy(inventory)), candidate)

    def test_all_projects_and_parked_images_protect_whole_pair(self):
        ledger, inventory = sample()
        # Simulate stopped containers or an external Compose service using a
        # SEMEL-built image. There is intentionally no project/status filter.
        inventory["allContainerImageIds"].append(record(1)["app"])
        candidate = planned(ledger, inventory)
        self.assertEqual(candidate["candidate"]["revision"], revision(2))
        inventory["parkedImageIds"].append(record(2)["migrate"])
        self.assertEqual(planned(ledger, inventory), {"status": "DRY_RUN_NO_ELIGIBLE_PAIR"})

    def test_alias_dangling_digests_catalogue_and_unproven_images_stay(self):
        fields = [
            ("tags", ["semel-app:latest-backup", M.tag("app", revision(1))]),
            ("tags", []), ("digests", ["fake.repo@sha256:" + "f" * 64]),
            ("shape", "index"), ("project", "foreign"),
            ("role", None), ("revision", None), ("platform", "linux/arm64"),
        ]
        for field, value in fields:
            with self.subTest(field=field, value=value):
                ledger, inventory = sample()
                inventory["images"][0][field] = value
                inventory["images"].append(image(record(6), "app"))
                inventory["images"].append(image(record(6), "migrate"))
                self.assertEqual(planned(ledger, inventory)["candidate"]["revision"], revision(2))

    def test_partial_or_masked_inventory_and_other_engine_fail_closed(self):
        for flag in ("images", "allContainers", "allParkedReferences"):
            ledger, inventory = sample()
            inventory["complete"][flag] = False
            self.assertEqual(planned(ledger, inventory), {"status": "HOLD_INCOMPLETE"})
        ledger, inventory = sample()
        inventory["engine"] = "b" * 64
        self.assertEqual(planned(ledger, inventory), {"status": "HOLD_INCOMPLETE"})
        ledger, inventory = sample()
        inventory["allContainerImageIds"].append(image_id(9999))
        self.assertEqual(planned(ledger, inventory), {"status": "HOLD_INCOMPLETE"})

    def test_active_and_two_verifiable_rollbacks_are_required(self):
        ledger, inventory = sample()
        inventory["activeAppImage"] = record(4)["app"]
        self.assertEqual(planned(ledger, inventory), {"status": "HOLD_ACTIVE_NOT_VERIFIED"})
        ledger, inventory = sample()
        inventory["images"] = [im for im in inventory["images"] if im["id"] != record(4)["migrate"]]
        self.assertEqual(planned(ledger, inventory), {"status": "HOLD_ROLLBACK_NOT_VERIFIED"})
        ledger, inventory = sample()
        ledger["records"] = ledger["records"][-2:]
        self.assertEqual(planned(ledger, inventory), {"status": "HOLD_ROLLBACK_NOT_VERIFIED"})

    def test_live_rollback_active_is_protected_independently_from_last_two(self):
        ledger, inventory = sample()
        inventory["active"] = revision(1)
        inventory["activeAppImage"] = record(1)["app"]
        inventory["allContainerImageIds"] = [record(1)["app"], image_id(1000)]
        self.assertEqual(planned(ledger, inventory)["candidate"]["revision"], revision(2))
        inventory["parkedImageIds"].append(record(2)["migrate"])
        second = planned(ledger, inventory)
        self.assertEqual(second["candidate"]["revision"], revision(3))

    def test_shared_ledger_id_is_never_reclaimed(self):
        ledger, inventory = sample()
        ledger["records"].append({"revision": revision(6), "app": record(1)["app"],
                                  "migrate": record(6)["migrate"]})
        inventory["images"].append(image(record(6), "migrate"))
        # The nonexistent newer rollback pair must not cause selection of an
        # older rollback as a speculative recovery.
        self.assertEqual(planned(ledger, inventory), {"status": "HOLD_ROLLBACK_NOT_VERIFIED"})
        ledger["records"].insert(1, ledger["records"].pop())
        self.assertEqual(planned(ledger, inventory)["candidate"]["revision"], revision(2))

    def test_inventory_alias_collision_or_bad_short_ids_are_rejected(self):
        ledger, inventory = sample()
        inventory["images"][1]["tags"] = inventory["images"][0]["tags"]
        with self.assertRaises(M.InvalidFixture):
            planned(ledger, inventory)
        ledger, inventory = sample()
        inventory["allContainerImageIds"][0] = record(5)["app"][:24]
        with self.assertRaises(M.InvalidFixture):
            planned(ledger, inventory)

    def test_approval_revalidation_is_simulation_only_and_fails_on_stale_state(self):
        ledger, inventory = sample()
        result = planned(ledger, inventory)
        standard = {"approval_digest": result["approvalDigest"], "expected_id": record(1)["app"],
                    "explicitly_enabled": True, "shared_lock_held": True}

        def check(**changes):
            return M.simulated_exact_id_approval(ledger, M.inventory_from(inventory), **(standard | changes))
        self.assertEqual(check(), "SIMULATION_EXACT_ID_ELIGIBLE")
        self.assertEqual(check(explicitly_enabled=False), "SIMULATION_HOLD")
        self.assertEqual(check(shared_lock_held=False), "SIMULATION_HOLD")
        self.assertEqual(check(expected_id=record(4)["app"]), "SIMULATION_HOLD")
        inventory["allContainerImageIds"].append(record(1)["migrate"])
        self.assertEqual(check(), "SIMULATION_HOLD")

    def test_cli_default_prints_fixed_status_without_ids_or_operational_details(self):
        ledger, inventory = sample()
        run = cmd("plan", {"ledger": ledger, "inventory": inventory})
        self.assertEqual((run.returncode, run.stdout, run.stderr), (0, "DRY_RUN_CANDIDATE\n", ""))
        run = cmd("plan", {"ledger": ledger, "inventory": inventory}, "--local-details")
        self.assertEqual(json.loads(run.stdout), planned(ledger, inventory))
        inventory["images"][0]["id"] = "production-secret-must-not-echo"
        run = cmd("plan", {"ledger": ledger, "inventory": inventory})
        self.assertEqual((run.returncode, run.stdout, run.stderr), (1, "HOLD_INVALID_FIXTURE\n", ""))

    def test_provenance_records_only_after_exact_deploy_domain_db_and_artifact_evidence(self):
        ledger, inventory = sample()
        ledger["records"].pop()
        proof = {
            "release": revision(5), "origin": M.APP_ORIGIN, "healthRevision": revision(5),
            "dbOk": True, "migrationsConfirmed": True,
            "sourceArchiveVerified": True, "requiredArtifactsVerified": True,
            "app": record(5)["app"], "migrate": record(5)["migrate"],
        }
        output = M.proposed_ledger(ledger, M.inventory_from(inventory), proof)
        self.assertEqual(output["records"][-1], record(5))
        self.assertEqual(len(ledger["records"]), 4)  # no caller/FS mutation
        for variant in [
            {"origin": "https://unverified.test"}, {"healthRevision": revision(4)}, {"dbOk": False},
            {"migrationsConfirmed": False}, {"sourceArchiveVerified": False},
            {"requiredArtifactsVerified": False}, {"requiredArtifactsVerified": 1},
            {"migrate": record(4)["migrate"]},
        ]:
            with self.subTest(variant=variant), self.assertRaises(M.InvalidFixture):
                M.proposed_ledger(ledger, M.inventory_from(inventory), proof | variant)
        self.assertEqual(M.proposed_ledger(output, M.inventory_from(inventory), proof), output)

    def test_release_existing_identity_cannot_be_rewritten_or_masked_by_a_mutable_tag(self):
        ledger, inventory = sample()
        proof = {"release": revision(5), "origin": M.APP_ORIGIN, "healthRevision": revision(5),
                 "dbOk": True, "migrationsConfirmed": True, "sourceArchiveVerified": True,
                 "requiredArtifactsVerified": True, "app": record(5)["app"], "migrate": record(5)["migrate"]}
        ledger["records"][-1]["app"] = record(6)["app"]
        with self.assertRaises(M.InvalidFixture):
            M.proposed_ledger(ledger, M.inventory_from(inventory), proof)
        ledger["records"].pop()
        inventory["images"][8]["tags"] = ["semel-app:latest"]
        inventory["images"] = [image for image in inventory["images"] if image["id"] != image_id(1003)]
        with self.assertRaises(M.InvalidFixture):
            M.proposed_ledger(ledger, M.inventory_from(inventory), proof)


class PreflightTests(unittest.TestCase):
    def test_old_exact_floor_and_sanitized_results(self):
        valid = {"architecture": "x86_64", "dockerFilesystemVerified": True,
                 "availableMiB": 5120, "availableInodes": 1}
        for delta, (code, expected) in [
            ({}, (0, "PREFLIGHT_READY")),
            ({"availableMiB": 5119}, (1, "PREFLIGHT_DOCKER_SPACE_BELOW_FLOOR")),
            ({"availableInodes": 0}, (1, "PREFLIGHT_DOCKER_NO_FREE_INODES")),
            ({"architecture": "aarch64"}, (1, "PREFLIGHT_UNEXPECTED_ARCH")),
            ({"dockerFilesystemVerified": False}, (1, "PREFLIGHT_FILESYSTEM_UNVERIFIED")),
            ({"availableMiB": True}, (1, "HOLD_INVALID_FIXTURE")),
            ({"availableInodes": -1}, (1, "HOLD_INVALID_FIXTURE")),
        ]:
            with self.subTest(delta=delta):
                run = cmd("preflight", valid | delta)
                self.assertEqual((run.returncode, run.stdout, run.stderr), (code, expected + "\n", ""))

    def test_duplicate_keys_and_unknown_output_fail_closed(self):
        invalid = '{"architecture":"x86_64","availableMiB":6000,"availableMiB":10}'
        run = subprocess.run([sys.executable, "-B", str(SOURCE), "preflight"],
                             input=invalid, capture_output=True, text=True, check=False)
        self.assertEqual((run.returncode, run.stdout, run.stderr), (1, "HOLD_INVALID_FIXTURE\n", ""))


if __name__ == "__main__":
    unittest.main()
