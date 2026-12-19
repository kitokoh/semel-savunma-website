"""Prepare the private SearXNG configuration without overwriting an existing file."""
import os, secrets
from pathlib import Path
root=Path(__file__).resolve().parents[1]
target=root/"searxng-config"/"settings.yml"
target.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
template=(root/"deploy"/"searxng"/"settings.example.yml").read_text()
text=template.replace("__GENERATED_SECRET__",secrets.token_hex(32))
try:
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
except FileExistsError:
    print("Configuration déjà présente, aucun écrasement.")
else:
    with os.fdopen(fd,"w") as f:f.write(text)
    print("Configuration SearXNG privée créée. Définis SEARXNG_URL=http://searxng:8080 dans .env.")
