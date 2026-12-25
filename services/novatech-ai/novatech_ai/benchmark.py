"""Reproducible synthetic-document benchmark. No real customer data."""
from pathlib import Path
from time import perf_counter
from statistics import median
from .contracts import LANGUAGES, parse_result, canonical
from .provider import ProviderError

CASES = [(f"translate-{lang}","translate",lang,
          "Fictional stationery shop Luma: order 123 contains 12 notebooks. Meeting Monday at 9:00.")
         for lang in LANGUAGES] + [
    ("summary-fr","summarize","fr","The shop has 12 notebooks. The delivery is not confirmed. The manager must check on Monday."),
    ("rewrite-tr","rewrite","tr","The library closes tomorrow. Please return the books before 5 PM."),
    ("actions-en","extract_actions","en","Lina will check the invoice on Monday. Sam must confirm the delivery by Tuesday.")
]

def available_mb(path=Path("/proc/meminfo")):
    try:
        for line in path.read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1])//1024
    except (OSError,ValueError,IndexError):
        pass
    return None

def benchmark(provider, max_seconds=120, min_free_mb=0, memory=available_mb, clock=perf_counter):
    if not 0 < max_seconds <= 900 or min_free_mb < 0:
        raise ValueError("Invalid benchmark limits")
    rows=[]
    for case,op,lang,source in CASES:
        before=memory()
        if min_free_mb and (before is None or before < min_free_mb):
            rows.append({"case":case,"status":"insufficient_memory","available_mb_before":before})
            break
        start=clock()
        try:
            result=parse_result(canonical(provider.generate(op,lang,source)))
            elapsed=round(clock()-start,3)
            rows.append({"case":case,"language":lang,"operation":op,
                         "seconds":elapsed,"status":"ok" if elapsed <= max_seconds else "too_slow",
                         "available_mb_before":before,"available_mb_after":memory(),
                         "result":result,"human_review_required":True})
        except ProviderError as exc:
            rows.append({"case":case,"status":"provider_error","code":exc.code})
        except (ValueError,TypeError):
            rows.append({"case":case,"status":"invalid_output"})
    durations=[r["seconds"] for r in rows if "seconds" in r]
    return {"provider":provider.name,"model":provider.model,"case_count":len(CASES),
            "completed":len(rows),"max_seconds_per_case":max_seconds,
            "median_seconds":median(durations) if durations else None,
            "automated_checks_passed":len(rows)==len(CASES) and all(r["status"]=="ok" for r in rows),
            "quality_validated":False,"notes":"Memory is host MemAvailable, not model peak RSS; review each result manually.",
            "cases":rows}
