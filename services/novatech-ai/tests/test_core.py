import io
import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from unittest.mock import Mock
from urllib.error import URLError
from novatech_ai.contracts import Request, Invalid, Conflict, Quota, NotFound, parse_result, LANGUAGES
from novatech_ai.provider import Ollama, ProviderError
from novatech_ai.store import Store
from novatech_ai.worker import execute_one, in_window, enough_memory

def request(key="test-key-1", **kw):
    return Request.parse(dict(operation="summarize",language="fr",source="Réunion lundi.",idempotency_key=key) | kw)

class Stub:
    name, model = "fake", "fixture"
    def generate(self, *args):
        return {"text":"Réunion lundi.","warnings":[]}

class QueueTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Store("sqlite:///" + str(Path(self.tmp.name) / "test.db"))
        self.db.initialize()
        self.a = self.db.create_tenant("Atelier A", daily_limit=4)
        self.b = self.db.create_tenant("Atelier B")
    def tearDown(self):
        self.tmp.cleanup()
    def submit(self, key="test-key-1", **kw):
        return self.db.submit(self.a["id"],request(key,**kw),now=100)[0]

    def test_auth_and_isolation(self):
        job = self.submit()
        self.assertEqual(self.db.authenticate(self.a["token"])["id"], self.a["id"])
        self.assertIsNone(self.db.authenticate("wrong"))
        self.assertEqual(self.db.list(self.b["id"]),[])
        with self.assertRaises(NotFound):
            self.db.get(self.b["id"],job["id"])
        with self.assertRaises(NotFound):
            self.db.decide(self.b["id"],job["id"],"cancel")

    def test_idempotency_and_conflict(self):
        a = self.submit()
        b, created = self.db.submit(self.a["id"],request(),now=200)
        self.assertFalse(created)
        self.assertEqual(a["id"],b["id"])
        with self.assertRaises(Conflict):
            self.submit(source="Changed")
        self.assertTrue(self.db.submit(self.b["id"], request(),now=100)[1])

    def test_daily_quota(self):
        for i in range(4):
            self.submit("test-key-"+str(i))
        with self.assertRaises(Quota):
            self.submit("test-key-new")
        self.assertFalse(self.db.submit(self.a["id"],request("test-key-0"),now=101)[1])
        self.assertTrue(self.db.submit(self.a["id"],request("test-key-new"),now=86400)[1])

    def test_background_review(self):
        job = self.submit()
        self.assertTrue(execute_one(self.db,Stub(),60,now=101))
        result = self.db.get(self.a["id"],job["id"])
        self.assertEqual(result["status"],"review")
        self.assertEqual(result["result"]["text"],"Réunion lundi.")
        self.assertEqual(self.db.decide(self.a["id"],job["id"],"approve",now=102)["status"],"approved")
        self.assertEqual([e["action"] for e in self.db.get(self.a["id"],job["id"])["events"]],
                         ["queued","claimed","review","approved"])
        with self.assertRaises(Conflict):
            self.db.decide(self.a["id"],job["id"],"reject")

    def test_lease_recovery(self):
        job = self.submit()
        first = self.db.claim(10,now=101)
        self.assertIsNone(self.db.claim(10,now=105))
        second = self.db.claim(10,now=111)
        self.assertEqual(second["id"],first["id"])
        self.assertNotEqual(second["lease_token"],first["lease_token"])
        self.assertFalse(self.db.finish(first,{},now=112))
        self.assertTrue(self.db.finish(second,{"text":"yes","warnings":[]},now=112))
        self.assertEqual(self.db.get(self.a["id"],job["id"])["attempts"],2)

    def test_exhausted_lease(self):
        job=self.submit()
        for now in (101,111,121):
            self.assertIsNotNone(self.db.claim(10,now=now))
        self.assertIsNone(self.db.claim(10,now=131))
        self.assertEqual(self.db.get(self.a["id"],job["id"])["status"],"failed")

    def test_retry_then_success(self):
        job = self.submit()
        claim = self.db.claim(10,now=100)
        self.assertTrue(self.db.finish(claim,error="offline",retryable=True,now=101))
        self.assertIsNone(self.db.claim(10,now=160))
        self.assertTrue(execute_one(self.db,Stub(),10,now=161))
        self.assertEqual(self.db.get(self.a["id"],job["id"])["status"],"review")

    def test_cancel_running(self):
        job=self.submit()
        active=self.db.claim(15,now=100)
        self.db.decide(self.a["id"],job["id"],"cancel",now=101)
        self.assertFalse(self.db.finish(active,{},now=102))
        self.assertEqual(self.db.get(self.a["id"],job["id"])["status"],"canceled")

    def test_delayed_job(self):
        job=self.submit(available_at=1000)
        self.assertIsNone(self.db.claim(10,now=999))
        self.assertEqual(self.db.claim(10,now=1000)["id"],job["id"])

    def test_concurrent_claims_do_not_duplicate(self):
        for i in range(4): self.submit("test-key-"+str(i))
        with ThreadPoolExecutor(max_workers=8) as pool:
            claims=list(pool.map(lambda _: self.db.claim(60,now=101),range(8)))
        ids=[claim["id"] for claim in claims if claim]
        self.assertEqual(len(ids),4)
        self.assertEqual(len(set(ids)),4)

    def test_concurrent_idempotency(self):
        with ThreadPoolExecutor(max_workers=8) as pool:
            results=list(pool.map(lambda _: self.db.submit(self.a["id"],request(),now=100),range(8)))
        self.assertEqual(sum(created for _,created in results),1)
        self.assertEqual(len({job["id"] for job,_ in results}),1)

    def test_restart_persists(self):
        job=self.submit()
        self.assertEqual(Store(self.db.url).get(self.a["id"],job["id"])["status"],"queued")

class ContractTests(unittest.TestCase):
    def test_all_languages(self):
        for lang in LANGUAGES:
            self.assertEqual(request(language=lang).language,lang)
    def test_bad_fields(self):
        for data in ({"operation":"send_email"},{"language":"xx"},{"source":""},{"source":"é"*4000},
                     {"available_at":True},{"tenant_id":"another"},{"model":"cloud"}):
            with self.subTest(data=data.keys()), self.assertRaises(Invalid):
                request(**data)
    def test_invalid_result(self):
        for raw in ('{}','null','{"text":"","warnings":[]}','{"text":"a","warnings":[1]}',
                    '{"text":"a","warnings":[],"extra":true}'):
            with self.assertRaises(Invalid):
                parse_result(raw)
    def test_local_provider_validates_destination(self):
        for url in ("https://api.example.com","http://external.example","http://localhost/path","http://x@localhost"):
            with self.assertRaises(ValueError):
                Ollama(url,"qwen3:4b")
        with self.assertRaises(ValueError):
            Ollama("http://localhost","model-cloud")
    def test_fake_ollama_http(self):
        opener=Mock()
        response=Mock()
        response.__enter__=Mock(return_value=response)
        response.__exit__=Mock(return_value=False)
        response.read.return_value=json.dumps({"done":True,"message":{"content":'{"text":"bonjour","warnings":[]}'}}).encode()
        opener.open.return_value=response
        provider=Ollama("http://localhost:11434","qwen3:4b",opener=opener)
        self.assertEqual(provider.generate("translate","fr","Hello")["text"],"bonjour")
        req=opener.open.call_args.args[0]
        data=json.loads(req.data)
        self.assertEqual(data["keep_alive"],0)
        self.assertFalse(data["stream"])
        self.assertEqual(req.full_url,"http://localhost:11434/api/chat")
        opener.open.side_effect=URLError("secret")
        with self.assertRaises(ProviderError) as result:
            provider.generate("translate","fr","Hello")
        self.assertEqual(result.exception.code,"model_unavailable")
    def test_hours_and_memory(self):
        now=datetime(2026,1,1,0,0,tzinfo=timezone.utc)
        self.assertTrue(in_window(now,"Europe/Istanbul",1,6))
        self.assertFalse(in_window(now,"Europe/Istanbul",6,10))
        self.assertTrue(in_window(now,"Europe/Istanbul",22,4))
        self.assertTrue(in_window(now,"Europe/Istanbul",0,0))
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"meminfo"
            p.write_text("MemAvailable:  4000000 kB\n")
            self.assertTrue(enough_memory(2000,p))
            self.assertFalse(enough_memory(6000,p))

