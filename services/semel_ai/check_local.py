"""Run with python check_local.py. Only synthetic data goes to localhost."""
import os
import secrets
import sys
import tempfile
from pathlib import Path
from app import core
import httpx
from fastapi.testclient import TestClient
from engine import app

def check():
    with httpx.Client(trust_env=False,timeout=5) as client:
        response = client.get("http://127.0.0.1:11434/api/tags")
        response.raise_for_status()
        names = [m["name"] for m in response.json()["models"] if "cloud" not in m["name"].lower()]
    name = os.getenv("SEMEL_MODEL")
    if not name and len(names)==1:
        name=names[0]
    if name not in names:
        sys.exit("Sélectionner SEMEL_MODEL parmi les modèles locaux installés : "+str(names))
    os.environ["SEMEL_MODEL"]=name
    os.environ["SEMEL_TOKEN"]=secrets.token_hex(32)
    os.environ["SEMEL_ENABLE_LEGACY_DRAFT"]="1"
    with tempfile.TemporaryDirectory() as tmp:
        core.DATABASE=Path(tmp)/"checks.db"
        with TestClient(app) as api:
            for lang in ("fr","en","tr","ar","ru","uk"):
                brief=dict(company="Atelier Exemple",language=lang,
                           facts={"meeting":"Réunion de présentation mercredi à 14 h à Istanbul."})
                r=api.post("/draft",json=brief,headers={"Authorization":"Bearer "+os.environ["SEMEL_TOKEN"]})
                r.raise_for_status()
                output=r.json()
                if output["status"]!="draft" or output["source_ids"]!=["meeting"]:
                    sys.exit("Brouillon non conforme")
                print(lang,output["subject"],output["body"],output["missing_facts"],sep="\n")
    print("Contrôles de structure réussis. Vérifier les langues et les faits à la lecture.")

if __name__=="__main__":
    try:
        check()
    except httpx.HTTPError as e:
        sys.exit("Échec du test local : "+str(e))
