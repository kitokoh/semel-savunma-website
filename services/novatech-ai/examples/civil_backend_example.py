"""Example backend integration for a civil application (fictional data only).

This example shows how a civil backend (for instance Leopardo civil) submits
a document to Novatech AI and reads the result. The service key stays on the
server: it is never sent to a browser or a mobile client.

Run against a local isolated instance:

    NOVATECH_OPERATOR_TOKEN=... python examples/civil_backend_example.py

The example only uses fictional text and never sends anything to a third
party. It does not modify or connect any existing module.
"""
import os
import sys

from novatech_ai.client import DocumentClient, ClientError


def main():
    url = os.environ.get("NOVATECH_URL", "http://127.0.0.1:8091")
    token = os.environ.get("NOVATECH_OPERATOR_TOKEN")
    if not token:
        print("Set NOVATECH_OPERATOR_TOKEN to an operator key (never a browser key).")
        return 2
    client = DocumentClient(url, token)
    try:
        caps = client.capabilities()
        print("capabilities:", caps["operations"], caps["languages"], "role:", caps["role"])
        job = client.submit(
            "summarize", "fr",
            "La bibliotheque municipale ferme a 18h. Le pret de livres est gratuit.",
            "leopardo-civil-demo-001",
        )
        print("submitted:", job["id"], job["status"])
        current = client.get(job["id"])
        print("status:", current["status"])
        if current.get("result"):
            print("result:", current["result"]["text"])
        return 0
    except ClientError as exc:
        print("client error:", exc)
        return 1


if __name__ == "__main__":
    sys.exit(main())
