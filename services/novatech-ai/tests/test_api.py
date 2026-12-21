import importlib.util
import tempfile
import unittest
from pathlib import Path
from novatech_ai.store import Store

@unittest.skipUnless(importlib.util.find_spec("fastapi") and importlib.util.find_spec("httpx"),"HTTP dependencies not installed")
class ApiTest(unittest.TestCase):
    def setUp(self):
        from novatech_ai.api import create_app
        from fastapi.testclient import TestClient
        self.tmp=tempfile.TemporaryDirectory()
        self.store=Store("sqlite:///"+str(Path(self.tmp.name)/"api.db"))
        self.store.initialize()
        self.client=TestClient(create_app(self.store))
        self.a=self.store.create_tenant("Fictional A")
        self.b=self.store.create_tenant("Fictional B")
        self.auth={"Authorization":"Bearer "+self.a["token"]}
        self.other={"Authorization":"Bearer "+self.b["token"]}
        self.payload={"operation":"translate","language":"tr","source":"Shop opens at 9", "idempotency_key":"demo-0001"}
    def tearDown(self):
        self.client.close()
        self.tmp.cleanup()
    def test_http_lifecycle(self):
        self.assertEqual(self.client.get("/ready").status_code,200)
        self.assertEqual(self.client.get("/v1/jobs").status_code,401)
        response=self.client.post("/v1/jobs",headers=self.auth,json=self.payload)
        self.assertEqual(response.status_code,201,response.text)
        jid=response.json()["id"]
        self.assertEqual(self.client.post("/v1/jobs",headers=self.auth,json=self.payload).status_code,200)
        self.assertEqual(self.client.get("/v1/jobs/"+jid,headers=self.other).status_code,404)
        self.assertEqual(self.client.post("/v1/jobs/"+jid+"/decision",headers=self.auth,json={"decision":"approve"}).status_code,409)
        self.assertEqual(self.client.post("/v1/jobs/"+jid+"/decision",headers=self.auth,json={"decision":"cancel"}).status_code,200)
        self.assertEqual(self.client.post("/v1/jobs",headers=self.auth,json=self.payload|{"model":"paid"}).status_code,422)
        self.assertEqual(self.client.post("/v1/jobs",headers=self.auth,content=b"x"*40000).status_code,413)

