"""Opt-in pg_dump/pg_restore round trip in disposable CI-only databases."""
import os
import re
import subprocess
import unittest
import uuid
from urllib.parse import urlsplit, urlunsplit
from novatech_ai.contracts import Request, NotFound
from novatech_ai.store import Store

@unittest.skipUnless(os.environ.get("NOVATECH_TEST_RESTORE") == "1",
                     "Restore recipe is enabled explicitly")
class RestoreRecipe(unittest.TestCase):
    def test_dump_and_restore_disposable_databases(self):
        import psycopg
        from psycopg import sql
        dsn = os.environ["NOVATECH_TEST_POSTGRES_URL"]
        container = os.environ["NOVATECH_TEST_POSTGRES_CONTAINER"]
        parts = urlsplit(dsn)
        # This test must never run against a production or non-CI DB.
        self.assertEqual(parts.scheme, "postgresql")
        self.assertEqual(parts.hostname, "127.0.0.1")
        self.assertEqual(parts.path, "/novatech_test")
        self.assertEqual(parts.username, "test")
        self.assertFalse(parts.query or parts.fragment)
        self.assertRegex(container, r"^[a-f0-9]{12,64}$")
        src = "nv_recipe_" + uuid.uuid4().hex
        dst = "nv_recipe_" + uuid.uuid4().hex
        self.assertNotEqual(src, dst)
        created = []
        with psycopg.connect(dsn, autocommit=True) as admin:
            try:
                for name in (src, dst):
                    admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
                    created.append(name)
                source = Store(urlunsplit(parts._replace(path="/" + src)))
                restored = Store(urlunsplit(parts._replace(path="/" + dst)))
                source.initialize()
                a = source.create_tenant("Fictional A")
                b = source.create_tenant("Fictional B")
                operator = source.issue_key(a["id"], "Operator", "operator")
                reviewer = source.issue_key(a["id"], "Reviewer", "reviewer")
                revoked = source.issue_key(a["id"], "Revoked", "reader")
                source.change_key(a["id"], revoked["id"])
                req = Request.parse({"operation":"summarize","language":"fr",
                                     "source":"The library opens at nine.",
                                     "idempotency_key":"backup-demo-001"})
                job, created_job = source.submit(a["id"], req, actor="key:"+operator["id"])
                self.assertTrue(created_job)
                claim = source.claim(60)
                source.finish(claim, {"text":"Bibliothèque à neuf heures", "warnings":[]},
                              "fixture", "fixture")
                source.decide(a["id"], job["id"], "approve", actor="key:"+reviewer["id"])
                expected = source.get(a["id"], job["id"])
                # Use the PostgreSQL server image's own version-matched tools.
                dump = subprocess.run(["docker","exec",container,"pg_dump","-U","test",
                                       "-Fc","--no-owner",src],check=True,stdout=subprocess.PIPE,
                                      stderr=subprocess.PIPE,timeout=60).stdout
                self.assertTrue(dump.startswith(b"PGDMP"))
                subprocess.run(["docker","exec","-i",container,"pg_restore","-U","test",
                                "--exit-on-error","--no-owner","-d",dst],
                               input=dump,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                               timeout=60,check=True)
                restored.ready()
                self.assertEqual(restored.get(a["id"], job["id"]),expected)
                self.assertEqual(restored.authenticate(operator["token"])["role"],"operator")
                self.assertEqual(restored.authenticate(reviewer["token"])["role"],"reviewer")
                self.assertIsNone(restored.authenticate(revoked["token"]))
                self.assertEqual(restored.list(b["id"]),[])
                with self.assertRaises(NotFound):
                    restored.get(b["id"], job["id"])
                self.assertEqual(restored.submit(a["id"],req)[0]["id"],job["id"])
                print("pg_dump/pg_restore: roles, revoked key, task, events, isolation and idempotency restored")
            finally:
                for name in reversed(created):
                    if not re.fullmatch(r"nv_recipe_[0-9a-f]{32}",name):
                        raise RuntimeError("Refusing to drop non-fixture database")
                    admin.execute(sql.SQL("DROP DATABASE {}").format(sql.Identifier(name)))
