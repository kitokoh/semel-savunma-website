"""Operator commands. Tenant tokens are emitted only when provisioned."""
import argparse
import json
from .settings import Settings
from .store import Store
from .provider import Ollama
from .contracts import LANGUAGES
from .benchmark import benchmark

def main():
    parser = argparse.ArgumentParser(prog="novatech_ai")
    subs = parser.add_subparsers(dest="command",required=True)
    subs.add_parser("init-db")
    tenant = subs.add_parser("tenant-add")
    tenant.add_argument("name")
    tenant.add_argument("--daily-limit",type=int,default=50)
    key = subs.add_parser("key-add")
    key.add_argument("tenant_id")
    key.add_argument("name")
    key.add_argument("role",choices=["operator","reviewer","reader"])
    keys = subs.add_parser("key-list")
    keys.add_argument("tenant_id")
    for command in ("key-rotate","key-revoke"):
        change = subs.add_parser(command)
        change.add_argument("tenant_id")
        change.add_argument("key_id")
    owner = subs.add_parser("owner-rotate")
    owner.add_argument("tenant_id")
    purge = subs.add_parser("retention")
    purge.add_argument("tenant_id")
    purge.add_argument("--days",type=int,required=True)
    purge.add_argument("--apply",action="store_true")
    bench = subs.add_parser("benchmark")
    bench.add_argument("--max-seconds",type=float,default=120)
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
    elif args.command == "key-add":
        print(json.dumps(store.issue_key(args.tenant_id,args.name,args.role),ensure_ascii=False))
    elif args.command == "key-list":
        print(json.dumps(store.list_keys(args.tenant_id),ensure_ascii=False))
    elif args.command in ("key-rotate","key-revoke"):
        print(json.dumps(store.change_key(args.tenant_id,args.key_id,rotate=args.command=="key-rotate")))
    elif args.command == "owner-rotate":
        print(json.dumps(store.rotate_owner(args.tenant_id)))
    elif args.command == "retention":
        print(json.dumps(store.purge(args.tenant_id,args.days,args.apply)))
    elif args.command == "benchmark":
        provider = Ollama(settings.ollama_url,settings.model,settings.timeout,
                          settings.context_tokens,settings.threads)
        report = benchmark(provider,args.max_seconds,settings.min_free_mb)
        print(json.dumps(report,ensure_ascii=False,indent=2))
        if not report["automated_checks_passed"]:
            raise SystemExit(1)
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

