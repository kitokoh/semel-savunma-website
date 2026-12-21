"""Operator commands. Tenant tokens are emitted only when provisioned."""
import argparse
import json
from .settings import Settings
from .store import Store
from .provider import Ollama
from .contracts import LANGUAGES

def main():
    parser = argparse.ArgumentParser(prog="novatech_ai")
    subs = parser.add_subparsers(dest="command",required=True)
    subs.add_parser("init-db")
    tenant = subs.add_parser("tenant-add")
    tenant.add_argument("name")
    tenant.add_argument("--daily-limit",type=int,default=50)
    subs.add_parser("worker")
    subs.add_parser("smoke")
    args = parser.parse_args()
    settings = Settings.load()
    store = Store(settings.database_url)
    if args.command == "init-db":
        store.initialize()
        print("Database initialized")
    elif args.command == "tenant-add":
        print(json.dumps(store.create_tenant(args.name,args.daily_limit),ensure_ascii=False))
    elif args.command == "worker":
        from .worker import run
        run()
    else:
        provider = Ollama(settings.ollama_url,settings.model,settings.timeout,
                          settings.context_tokens,settings.threads)
        for lang in LANGUAGES:
            result = provider.generate("translate",lang,
                "Our fictional stationery shop opens on Monday at 9:00. The order contains 12 notebooks.")
            print(json.dumps({"language":lang,"result":result},ensure_ascii=False))
        print("Six structured results returned; verify accuracy and language manually.")

if __name__ == "__main__":
    main()

