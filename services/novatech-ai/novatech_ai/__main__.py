"""Operator commands. Tenant tokens are emitted only when provisioned."""
import argparse
import json
from .settings import Settings
from .store import Store
from .provider import Ollama
from .contracts import LANGUAGES
from .benchmark import benchmark, summarize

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
    bench.add_argument("--min-free-mb",type=int,default=None)
    bench.add_argument("--output",default=None,help="Write the JSON report to this file")
    bench.add_argument("--summary",action="store_true",help="Print the per-language summary")
    bench.add_argument("--require-language-screen",action="store_true",help="Fail on obvious untranslated/script/number regressions")
    pre = subs.add_parser("preflight")
    pre.add_argument("--backup",default=None,help="Backup archive to verify (optional)")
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
        min_free = settings.min_free_mb if args.min_free_mb is None else args.min_free_mb
        report = benchmark(provider,args.max_seconds,min_free)
        if args.summary:
            report["summary"] = summarize(report)
        text = json.dumps(report,ensure_ascii=False,indent=2)
        if args.output:
            from pathlib import Path
            Path(args.output).write_text(text,encoding="utf-8")
        print(text)
        if (not report["automated_checks_passed"] or
                (args.require_language_screen and not report["language_screen"]["passed"])):
            raise SystemExit(1)
    elif args.command == "preflight":
        from .preflight import check_resources, check_config, check_backup_restore, rollback_plan
        import os
        report = {"resources": check_resources(), "config": check_config(os.environ),
                  "rollback": rollback_plan()}
        if args.backup:
            report["backup"] = check_backup_restore(args.backup)
        print(json.dumps(report,ensure_ascii=False,indent=2))
        if not (report["resources"]["ok"] and report["config"]["ok"]
                and report.get("backup",{"ok":True})["ok"]):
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

