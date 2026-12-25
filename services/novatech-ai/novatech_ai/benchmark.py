"""Reproducible synthetic-document benchmark. No real customer data.

The benchmark measures latency and host memory on fictional civil documents
in the six supported languages. It never contacts anyone and never sends
prospecting material. Automated checks are structural only: a human must
review every generated text for linguistic quality.
"""
from pathlib import Path
from time import perf_counter
from statistics import median
from .contracts import LANGUAGES, parse_result, canonical
from .provider import ProviderError

# Fictional civil documents, one per language plus one per operation.
CASES = [(f"translate-{lang}", "translate", lang,
          "Fictional stationery shop Luma: order 123 contains 12 notebooks. Meeting Monday at 9:00.")
         for lang in LANGUAGES] + [
    ("summary-fr", "summarize", "fr", "The shop has 12 notebooks. The delivery is not confirmed. The manager must check on Monday."),
    ("rewrite-tr", "rewrite", "tr", "The library closes tomorrow. Please return the books before 5 PM."),
    ("actions-en", "extract_actions", "en", "Lina will check the invoice on Monday. Sam must confirm the delivery by Tuesday."),
]

# Default acceptance thresholds (documented in docs/BENCHMARK.md).
DEFAULT_THRESHOLDS = {
    "max_seconds_per_case": 120.0,
    "min_free_mb": 0,
    "required_languages": tuple(LANGUAGES),
    "required_operations": ("translate", "summarize", "rewrite", "extract_actions"),
}


def available_mb(path=Path("/proc/meminfo")):
    try:
        for line in path.read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) // 1024
    except (OSError, ValueError, IndexError):
        pass
    return None


def benchmark(provider, max_seconds=120, min_free_mb=0, memory=available_mb, clock=perf_counter):
    if not 0 < max_seconds <= 900 or min_free_mb < 0:
        raise ValueError("Invalid benchmark limits")
    rows = []
    for case, op, lang, source in CASES:
        before = memory()
        if min_free_mb and (before is None or before < min_free_mb):
            rows.append({"case": case, "status": "insufficient_memory", "available_mb_before": before})
            break
        start = clock()
        try:
            result = parse_result(canonical(provider.generate(op, lang, source)))
            elapsed = round(clock() - start, 3)
            rows.append({"case": case, "language": lang, "operation": op,
                         "seconds": elapsed, "status": "ok" if elapsed <= max_seconds else "too_slow",
                         "available_mb_before": before, "available_mb_after": memory(),
                         "result": result, "human_review_required": True})
        except ProviderError as exc:
            rows.append({"case": case, "status": "provider_error", "code": exc.code})
        except (ValueError, TypeError):
            rows.append({"case": case, "status": "invalid_output"})
    durations = [r["seconds"] for r in rows if "seconds" in r]
    return {"provider": provider.name, "model": provider.model, "case_count": len(CASES),
            "completed": len(rows), "max_seconds_per_case": max_seconds,
            "median_seconds": median(durations) if durations else None,
            "automated_checks_passed": len(rows) == len(CASES) and all(r["status"] == "ok" for r in rows),
            "quality_validated": False,
            "notes": "Memory is host MemAvailable, not model peak RSS; review each result manually.",
            "cases": rows}


def summarize(report, thresholds=None):
    """Per-language and per-operation summary plus threshold verdicts.

    Returns a dict with `languages`, `operations`, `thresholds` and
    `manual_review_required`. It never claims linguistic quality: the
    `quality_validated` flag stays False until a human signs off.
    """
    limits = dict(DEFAULT_THRESHOLDS)
    if thresholds:
        limits.update(thresholds)
    rows = report.get("cases", [])
    languages = {}
    for lang in limits["required_languages"]:
        lang_rows = [r for r in rows if r.get("language") == lang]
        ok = [r for r in lang_rows if r.get("status") == "ok"]
        languages[lang] = {
            "cases": len(lang_rows),
            "ok": len(ok),
            "median_seconds": median([r["seconds"] for r in ok]) if ok else None,
            "max_seconds": max([r["seconds"] for r in ok]) if ok else None,
            "covered": len(lang_rows) > 0,
        }
    operations = {}
    for op in limits["required_operations"]:
        op_rows = [r for r in rows if r.get("operation") == op]
        operations[op] = {"cases": len(op_rows),
                          "ok": sum(1 for r in op_rows if r.get("status") == "ok")}
    missing_languages = [l for l, v in languages.items() if not v["covered"]]
    missing_operations = [o for o, v in operations.items() if v["cases"] == 0]
    slow = [r["case"] for r in rows if r.get("status") == "too_slow"]
    verdict = {
        "all_cases_ok": report.get("automated_checks_passed") is True,
        "missing_languages": missing_languages,
        "missing_operations": missing_operations,
        "too_slow": slow,
        "max_seconds_per_case": limits["max_seconds_per_case"],
        "min_free_mb": limits["min_free_mb"],
    }
    verdict["passed"] = (verdict["all_cases_ok"] and not missing_languages
                         and not missing_operations and not slow)
    return {"languages": languages, "operations": operations,
            "thresholds": verdict, "manual_review_required": True,
            "quality_validated": False}
