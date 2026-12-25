"""Optional live PostgreSQL test against a disposable DB, isolated in a random schema."""
import os
import uuid
import unittest
from concurrent.futures import ThreadPoolExecutor
from novatech_ai.store import Store
from novatech_ai.contracts import Request, NotFound

@unittest.skipUnless(os.getenv("NOVATECH_TEST_POSTGRES_URL"),"Dedicated PostgreSQL test DB not configured")
class PostgresTest(unittest.TestCase):
    def test_queue(self):
        import psycopg
        from psycopg import sql
        from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
        dsn=os.environ["NOVATECH_TEST_POSTGRES_URL"]
        schema="test_"+uuid.uuid4().hex
        with psycopg.connect(dsn,autocommit=True) as admin:
            admin.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(schema)))
            try:
                parts=urlsplit(dsn)
                params=dict(parse_qsl(parts.query))
                params["options"]="-csearch_path="+schema
                store=Store(urlunsplit(parts._replace(query=urlencode(params))))
                store.initialize()
                a=store.create_tenant("Fictional A")
                b=store.create_tenant("Fictional B")
                req=Request.parse({"operation":"summarize","language":"en","source":"Shop opens at 9","idempotency_key":"case-001"})
                with ThreadPoolExecutor(max_workers=4) as pool:
                    results=list(pool.map(lambda _: store.submit(a["id"],req,now=100),range(4)))
                self.assertEqual(sum(created for _,created in results),1)
                jid=results[0][0]["id"]
                with self.assertRaises(NotFound): store.get(b["id"],jid)
                with ThreadPoolExecutor(max_workers=4) as pool:
                    claims=list(pool.map(lambda _:store.claim(60,now=101),range(4)))
                self.assertEqual(len([x for x in claims if x]),1)
                claim=next(x for x in claims if x)
                self.assertTrue(store.finish(claim,{"text":"done","warnings":[]},now=102))
                self.assertEqual(store.decide(a["id"],jid,"approve",now=103)["status"],"approved")
                key=store.issue_key(a["id"],"Reviewer","reviewer")
                self.assertEqual(store.authenticate(key["token"])["role"],"reviewer")
                new=store.change_key(a["id"],key["id"],rotate=True)
                self.assertIsNone(store.authenticate(key["token"]))
                self.assertEqual(store.authenticate(new["token"])["id"],a["id"])
                self.assertEqual(store.purge(a["id"],7,now=7*86400+200)["eligible"],1)
                self.assertEqual(store.purge(a["id"],7,apply=True,now=7*86400+200)["deleted"],1)
                with self.assertRaises(NotFound): store.get(a["id"],jid)
            finally:
                admin.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(schema)))

