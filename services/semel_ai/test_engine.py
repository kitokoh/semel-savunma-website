import os
from unittest.mock import patch
from fastapi.testclient import TestClient
from engine import app
client = TestClient(app)
def test_flow():
    data = dict(company="Example", language="fr", facts={"a":"Réunion mercredi"})
    headers = {"Authorization":"Bearer test"}
    with patch.dict(os.environ, SEMEL_TOKEN="test", SEMEL_MODEL="test"), patch("engine.generate") as gen:
        assert client.post("/draft",json=data).status_code == 401
        gen.assert_not_called()
        def run():
            return client.post("/draft",headers=headers,json=data)
        gen.return_value = '{"subject":"Réunion","body":"Bonjour, réunion mercredi.","source_ids":["a"],"missing_facts":[]}'
        assert run().json()["status"] == "draft"
        gen.return_value = gen.return_value.replace('"a"', '"b"')
        assert run().status_code == 502
        gen.return_value = "{}"
        assert run().status_code == 502
        os.environ["SEMEL_MODEL"] = ""
        assert run().status_code == 503
