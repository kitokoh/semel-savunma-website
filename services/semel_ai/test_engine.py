import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from engine import app
from app import core, main

class PilotTests(unittest.TestCase):
    def test_legacy_route_and_same_application(self):
        self.assertIs(app, main.app)
        data = dict(company="Example", language="fr", facts={"a":"Réunion mercredi"})
        token="t"*32
        headers = {"Authorization":"Bearer "+token}
        with tempfile.TemporaryDirectory() as tmp, patch.object(core,"DATABASE",Path(tmp)/"test.db"), patch.dict(os.environ, SEMEL_ENABLE_LEGACY_DRAFT="0", SEMEL_TOKEN=token, SEMEL_MODEL="test", SEND_MODE="simulate"), patch("app.pilot.generate") as gen, TestClient(app) as client:
            self.assertEqual(client.post("/draft",headers=headers,json=data).status_code,404)
            gen.assert_not_called()
            os.environ["SEMEL_ENABLE_LEGACY_DRAFT"]="1"
            self.assertEqual(client.post("/draft",json=data).status_code,401)
            gen.assert_not_called()
            def run(): return client.post("/draft",headers=headers,json=data)
            gen.return_value = '{"subject":"Réunion","body":"Bonjour, réunion mercredi.","source_ids":["a"],"missing_facts":[]}'
            for lang in ("fr","en","tr","ar","ru","uk"):
                data["language"]=lang
                self.assertEqual(run().json()["status"],"draft")
            gen.return_value = gen.return_value.replace('"a"', '"b"')
            self.assertEqual(run().status_code,502)
            gen.return_value = "{}"
            self.assertEqual(run().status_code,502)
            os.environ["SEMEL_MODEL"] = "remote-cloud"
            self.assertEqual(run().status_code,503)
            os.environ["SEMEL_MODEL"] = ""
            self.assertEqual(run().status_code,503)
            with core.tx() as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM messages").fetchone()[0],0)
