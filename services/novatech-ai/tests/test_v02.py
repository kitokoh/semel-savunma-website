import json
import tempfile
from pathlib import Path
import unittest
from unittest.mock import Mock
from novatech_ai.store import Store
from novatech_ai.contracts import Request, NotFound
from novatech_ai.benchmark import benchmark, CASES
from novatech_ai.provider import ExternalDocumentAdapter, ProviderError
from novatech_ai.client import DocumentClient

def req(key):
    return Request.parse({"operation":"summarize","language":"fr","source":"Library opens at 9.","idempotency_key":key})

class SecurityTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.store=Store("sqlite:///"+str(Path(self.temp.name)/"test.db"))
        self.store.initialize()
        self.a=self.store.create_tenant("A")
        self.b=self.store.create_tenant("B")
    def tearDown(self):
        self.temp.cleanup()
    def test_roles_rotation_and_revocation(self):
        key=self.store.issue_key(self.a["id"],"Reviewer","reviewer")
        self.assertEqual(self.store.authenticate(key["token"])["role"],"reviewer")
        self.assertEqual(self.store.list_keys(self.a["id"])[0]["id"],key["id"])
        self.assertNotIn("token_hash",self.store.list_keys(self.a["id"])[0])
        self.assertEqual(self.store.list_keys(self.b["id"]),[])
        with self.assertRaises(NotFound):
            self.store.change_key(self.b["id"],key["id"],rotate=True)
        new=self.store.change_key(self.a["id"],key["id"],rotate=True)
        self.assertIsNone(self.store.authenticate(key["token"]))
        self.assertEqual(self.store.authenticate(new["token"])["id"],self.a["id"])
        self.store.change_key(self.a["id"],key["id"])
        self.assertIsNone(self.store.authenticate(new["token"]))
        owner=self.store.rotate_owner(self.a["id"])
        self.assertIsNone(self.store.authenticate(self.a["token"]))
        self.assertEqual(self.store.authenticate(owner["token"])["role"],"owner")
    def test_retention_scoped_and_dry_run(self):
        a=self.store.submit(self.a["id"],req("a-case-001"),now=100)[0]
        b=self.store.submit(self.b["id"],req("b-case-001"),now=100)[0]
        queued=self.store.submit(self.a["id"],req("a-case-002"),now=100)[0]
        self.store.decide(self.a["id"],a["id"],"cancel",now=101)
        self.store.decide(self.b["id"],b["id"],"cancel",now=101)
        now=8*86400
        self.assertEqual(self.store.purge(self.a["id"],7,now=now)["eligible"],1)
        self.assertEqual(self.store.get(self.a["id"],a["id"])["status"],"canceled")
        self.assertEqual(self.store.purge(self.a["id"],7,True,now)["deleted"],1)
        with self.assertRaises(NotFound): self.store.get(self.a["id"],a["id"])
        self.assertEqual(self.store.get(self.b["id"],b["id"])["status"],"canceled")
        self.assertEqual(self.store.get(self.a["id"],queued["id"])["status"],"queued")
        with self.assertRaises(ValueError): self.store.purge(self.a["id"],1)
    def test_migration_idempotent(self):
        self.store.initialize()
        self.assertEqual(self.store.authenticate(self.a["token"])["id"],self.a["id"])
        self.store.ready()

class EvaluationTest(unittest.TestCase):
    def test_benchmark_structural_not_quality(self):
        stub=Mock(name="fake")
        stub.name="fake";stub.model="fixture"
        stub.generate.return_value={"text":"fixture","warnings":[]}
        report=benchmark(stub,memory=lambda:9000)
        self.assertEqual(report["case_count"],9)
        self.assertTrue(report["automated_checks_passed"])
        self.assertFalse(report["quality_validated"])
        self.assertEqual(stub.generate.call_count,9)
    def test_benchmark_memory_guard(self):
        stub=Mock();stub.name="fake";stub.model="fixture"
        report=benchmark(stub,min_free_mb=6000,memory=lambda:1000)
        self.assertFalse(report["automated_checks_passed"])
        self.assertEqual(report["cases"][0]["status"],"insufficient_memory")
        stub.generate.assert_not_called()
    def test_external_adapter_requires_consent_and_synthetic_fixture(self):
        transport=Mock(return_value=json.dumps({"text":"fixture","warnings":[]}))
        with self.assertRaises(ValueError):
            ExternalDocumentAdapter("test",transport)
        adapter=ExternalDocumentAdapter("test",transport,consent=True)
        with self.assertRaises(ProviderError): adapter.generate("translate","fr","private document")
        transport.assert_not_called()
        _,op,lang,source=CASES[0]
        self.assertEqual(adapter.generate(op,lang,source)["text"],"fixture")
        self.assertEqual(transport.call_count,1)
    def test_client_loopback_only_and_mocked_request(self):
        for url in ("https://example.com","http://example.com","http://localhost/path","http://user@localhost"):
            with self.assertRaises(ValueError): DocumentClient(url,"key")
        opener=Mock()
        response=Mock()
        response.__enter__=Mock(return_value=response)
        response.__exit__=Mock(return_value=False)
        response.read.return_value=b'{"id":"fixture"}'
        opener.open.return_value=response
        client=DocumentClient("http://127.0.0.1:8091","test-key",opener=opener)
        self.assertEqual(client.submit("summarize","fr","Library","library-001")["id"],"fixture")
        request=opener.open.call_args.args[0]
        self.assertEqual(request.full_url,"http://127.0.0.1:8091/v1/jobs")
        self.assertEqual(request.headers["Authorization"],"Bearer test-key")
        with self.assertRaises(ValueError): client.get("../health")
