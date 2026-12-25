import importlib.util
import tempfile
import unittest
from pathlib import Path
from novatech_ai.store import Store
from novatech_ai.client import DocumentClient, ClientError


@unittest.skipUnless(importlib.util.find_spec("fastapi") and importlib.util.find_spec("httpx"),
                     "HTTP dependencies not installed")
class IntegrationContractTest(unittest.TestCase):
    """Contract tests for a civil backend using fictional data only."""

    def setUp(self):
        from novatech_ai.api import create_app
        from fastapi.testclient import TestClient
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store("sqlite:///" + str(Path(self.tmp.name) / "contract.db"))
        self.store.initialize()
        self.client = TestClient(create_app(self.store))
        self.tenant = self.store.create_tenant("Leopardo Test")
        self.other = self.store.create_tenant("Autre Test")
        self.operator = self.store.issue_key(self.tenant["id"], "Op test", "operator")
        self.reviewer = self.store.issue_key(self.tenant["id"], "Val test", "reviewer")
        self.reader = self.store.issue_key(self.tenant["id"], "Lect test", "reader")

    def tearDown(self):
        self.client.close()
        self.tmp.cleanup()

    def h(self, key):
        return {"Authorization": "Bearer " + key["token"]}

    def test_documented_flow_with_fictional_document(self):
        payload = {"operation": "summarize", "language": "fr",
                   "source": "La bibliotheque municipale ferme a 18h.",
                   "idempotency_key": "leopardo-civil-demo-001"}
        created = self.client.post("/v1/jobs", headers=self.h(self.operator), json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        jid = created.json()["id"]
        replay = self.client.post("/v1/jobs", headers=self.h(self.operator), json=payload)
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(replay.json()["id"], jid)
        conflict = self.client.post("/v1/jobs", headers=self.h(self.operator),
                                    json=payload | {"source": "Autre texte fictif."})
        self.assertEqual(conflict.status_code, 409)
        claim = self.store.claim(300)
        self.store.finish(claim, {"text": "Fermeture a 18h.", "warnings": []})
        self.assertEqual(self.client.get("/v1/jobs/" + jid, headers=self.h(self.reader)).json()["status"], "review")
        self.assertEqual(self.client.post("/v1/jobs/" + jid + "/decision",
                                          headers=self.h(self.operator),
                                          json={"decision": "approve"}).status_code, 403)
        self.assertEqual(self.client.post("/v1/jobs/" + jid + "/decision",
                                          headers=self.h(self.reviewer),
                                          json={"decision": "approve"}).status_code, 200)
        self.assertEqual(self.client.get("/v1/jobs/" + jid, headers=self.h(self.reader)).json()["status"], "approved")

    def test_tenant_isolation_and_reader_denied(self):
        payload = {"operation": "translate", "language": "en",
                   "source": "Fictional text.", "idempotency_key": "isolation-0001"}
        jid = self.client.post("/v1/jobs", headers=self.h(self.operator), json=payload).json()["id"]
        self.assertEqual(self.client.get("/v1/jobs/" + jid, headers=self.h(self.other)).status_code, 404)
        self.assertEqual(self.client.post("/v1/jobs", headers=self.h(self.reader), json=payload).status_code, 403)
        self.assertEqual(self.client.post("/v1/jobs/" + jid + "/decision",
                                          headers=self.h(self.reader),
                                          json={"decision": "cancel"}).status_code, 403)

    def test_client_rejects_non_loopback(self):
        with self.assertRaises(ValueError):
            DocumentClient("https://example.com", "key")
        with self.assertRaises(ValueError):
            DocumentClient("http://127.0.0.1:8091", "")
