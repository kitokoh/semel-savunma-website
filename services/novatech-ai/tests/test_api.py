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


    def test_roles_console_and_revocation(self):
        def headers(role):
            key=self.store.issue_key(self.a["id"],role,role)
            return key,{"Authorization":"Bearer "+key["token"]}
        operator,op=headers("operator")
        reviewer,rev=headers("reviewer")
        reader,rd=headers("reader")
        self.assertEqual(self.client.get("/console/").status_code,200)
        self.assertIn("script-src 'self'",self.client.get("/console/").headers["content-security-policy"])
        self.assertEqual(self.client.get("/console/app.js").status_code,200)
        self.assertEqual(self.client.get("/console/style.css").status_code,200)
        self.assertEqual(self.client.get("/v1/capabilities",headers=op).json()["role"],"operator")
        self.assertEqual(self.client.get("/v1/jobs",headers=rd).headers["cache-control"],"no-store")
        self.assertEqual(self.client.post("/v1/jobs",headers=rev,json=self.payload).status_code,403)
        self.assertEqual(self.client.post("/v1/jobs",headers=rd,json=self.payload).status_code,403)
        job=self.client.post("/v1/jobs",headers=op,json=self.payload)
        self.assertEqual(job.status_code,201,job.text)
        jid=job.json()["id"]
        claim=self.store.claim(300)
        self.store.finish(claim,{"text":"Result","warnings":[]})
        self.assertEqual(self.client.post("/v1/jobs/"+jid+"/decision",headers=op,json={"decision":"approve"}).status_code,403)
        self.assertEqual(self.client.post("/v1/jobs/"+jid+"/decision",headers=rd,json={"decision":"cancel"}).status_code,403)
        self.assertEqual(self.client.post("/v1/jobs/"+jid+"/decision",headers=rev,json={"decision":"approve"}).status_code,200)
        events=self.client.get("/v1/jobs/"+jid,headers=rd).json()["events"]
        self.assertEqual(events[0]["actor"],"key:"+operator["id"])
        self.assertEqual(events[-1]["actor"],"key:"+reviewer["id"])
        self.store.change_key(self.a["id"],reader["id"])
        self.assertEqual(self.client.get("/v1/jobs",headers=rd).status_code,401)
