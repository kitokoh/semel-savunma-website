import importlib.util
import tempfile
import unittest
from pathlib import Path
from novatech_ai.store import Store
from novatech_ai.contracts import Request, NotFound


def req(key):
    return Request.parse({"operation": "summarize", "language": "fr",
                          "source": "Document civil fictif.", "idempotency_key": key})


class IsolationRegressionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store("sqlite:///" + str(Path(self.tmp.name) / "sec.db"))
        self.store.initialize()
        self.a = self.store.create_tenant("Tenant A")
        self.b = self.store.create_tenant("Tenant B")

    def tearDown(self):
        self.tmp.cleanup()

    def test_roles_are_distinct_and_audited(self):
        op = self.store.issue_key(self.a["id"], "Op", "operator")
        rev = self.store.issue_key(self.a["id"], "Rev", "reviewer")
        rd = self.store.issue_key(self.a["id"], "Rd", "reader")
        self.assertEqual(self.store.authenticate(op["token"])["role"], "operator")
        self.assertEqual(self.store.authenticate(rev["token"])["role"], "reviewer")
        self.assertEqual(self.store.authenticate(rd["token"])["role"], "reader")
        job = self.store.submit(self.a["id"], req("sec-case-001"), actor="key:" + op["id"])[0]
        claim = self.store.claim(300)
        self.store.finish(claim, {"text": "ok", "warnings": []})
        self.store.decide(self.a["id"], job["id"], "approve", actor="key:" + rev["id"])
        events = self.store.get(self.a["id"], job["id"])["events"]
        self.assertEqual(events[0]["actor"], "key:" + op["id"])
        self.assertEqual(events[-1]["actor"], "key:" + rev["id"])

    def test_cross_tenant_access_denied(self):
        job = self.store.submit(self.a["id"], req("sec-case-002"))[0]
        with self.assertRaises(NotFound):
            self.store.get(self.b["id"], job["id"])
        with self.assertRaises(NotFound):
            self.store.decide(self.b["id"], job["id"], "cancel")
        self.assertEqual(self.store.list(self.b["id"]), [])

    def test_rotation_and_revocation_immediate(self):
        key = self.store.issue_key(self.a["id"], "Op", "operator")
        rotated = self.store.change_key(self.a["id"], key["id"], rotate=True)
        self.assertIsNone(self.store.authenticate(key["token"]))
        self.assertEqual(self.store.authenticate(rotated["token"])["role"], "operator")
        self.store.change_key(self.a["id"], key["id"])
        self.assertIsNone(self.store.authenticate(rotated["token"]))
        owner = self.store.rotate_owner(self.a["id"])
        self.assertIsNone(self.store.authenticate(self.a["token"]))
        self.assertEqual(self.store.authenticate(owner["token"])["role"], "owner")

    def test_retention_never_purges_active_jobs(self):
        done = self.store.submit(self.a["id"], req("sec-case-003"), now=100)[0]
        self.store.decide(self.a["id"], done["id"], "cancel", now=101)
        pending = self.store.submit(self.a["id"], req("sec-case-004"), now=100)[0]
        result = self.store.purge(self.a["id"], 7, True, now=8 * 86400)
        self.assertEqual(result["deleted"], 1)
        with self.assertRaises(NotFound):
            self.store.get(self.a["id"], done["id"])
        self.assertEqual(self.store.get(self.a["id"], pending["id"])["status"], "queued")

    def test_tokens_never_returned_by_listing(self):
        self.store.issue_key(self.a["id"], "Op", "operator")
        for row in self.store.list_keys(self.a["id"]):
            self.assertNotIn("token", row)
            self.assertNotIn("token_hash", row)


@unittest.skipUnless(importlib.util.find_spec("fastapi") and importlib.util.find_spec("httpx"),
                     "HTTP dependencies not installed")
class RoleHttpRegressionTest(unittest.TestCase):
    def setUp(self):
        from novatech_ai.api import create_app
        from fastapi.testclient import TestClient
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store("sqlite:///" + str(Path(self.tmp.name) / "secapi.db"))
        self.store.initialize()
        self.client = TestClient(create_app(self.store))
        self.tenant = self.store.create_tenant("Tenant HTTP")
        self.payload = {"operation": "translate", "language": "en",
                        "source": "Fictional text.", "idempotency_key": "sec-http-0001"}

    def tearDown(self):
        self.client.close()
        self.tmp.cleanup()

    def h(self, role):
        key = self.store.issue_key(self.tenant["id"], role, role)
        return key, {"Authorization": "Bearer " + key["token"]}

    def test_operator_cannot_approve_reviewer_cannot_create(self):
        op, op_h = self.h("operator")
        rev, rev_h = self.h("reviewer")
        rd, rd_h = self.h("reader")
        self.assertEqual(self.client.post("/v1/jobs", headers=rev_h, json=self.payload).status_code, 403)
        self.assertEqual(self.client.post("/v1/jobs", headers=rd_h, json=self.payload).status_code, 403)
        jid = self.client.post("/v1/jobs", headers=op_h, json=self.payload).json()["id"]
        claim = self.store.claim(300)
        self.store.finish(claim, {"text": "ok", "warnings": []})
        self.assertEqual(self.client.post("/v1/jobs/" + jid + "/decision", headers=op_h,
                                          json={"decision": "approve"}).status_code, 403)
        self.assertEqual(self.client.post("/v1/jobs/" + jid + "/decision", headers=rd_h,
                                          json={"decision": "cancel"}).status_code, 403)
        self.assertEqual(self.client.post("/v1/jobs/" + jid + "/decision", headers=rev_h,
                                          json={"decision": "approve"}).status_code, 200)
        self.store.change_key(self.tenant["id"], rd["id"])
        self.assertEqual(self.client.get("/v1/jobs", headers=rd_h).status_code, 401)
