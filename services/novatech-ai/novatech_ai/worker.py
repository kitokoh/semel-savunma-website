"""Single-worker background execution with a persistent lease."""
from datetime import datetime
import logging
from pathlib import Path
import time
from zoneinfo import ZoneInfo
from .contracts import canonical, parse_result
from .provider import Ollama, ProviderError
from .settings import Settings
from .store import Store

log = logging.getLogger("novatech.worker")

def in_window(now, zone, start, end):
    hour = now.astimezone(ZoneInfo(zone)).hour
    if start == end:
        return True
    return start <= hour < end if start < end else (hour >= start or hour < end)

def enough_memory(min_mb, path=Path("/proc/meminfo")):
    if not min_mb:
        return True
    try:
        values = {line.split(":")[0]: int(line.split()[1]) for line in path.read_text().splitlines() if ":" in line}
        return values["MemAvailable"] >= min_mb * 1024
    except (OSError, KeyError, ValueError, IndexError):
        return False

def execute_one(store, provider, lease_seconds, now=None):
    # No action beyond document processing is available to the model.
    job = store.claim(lease_seconds, now=now)
    if not job:
        return False
    try:
        result = parse_result(canonical(provider.generate(job["operation"],job["language"],job["source"])))
    except ProviderError as exc:
        ok = store.finish(job,provider=provider.name,model=provider.model,error=exc.code,retryable=exc.retryable,now=now)
    except Exception:
        ok = store.finish(job,provider=provider.name,model=provider.model,error="processing_error",now=now)
    else:
        ok = store.finish(job,result,provider.name,provider.model,now=now)
    if not ok:
        log.warning("Lease no longer valid; discarded result")
    return True

def run():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    settings = Settings.load()
    store = Store(settings.database_url)
    provider = Ollama(settings.ollama_url, settings.model, settings.timeout,
                      settings.context_tokens, settings.threads)
    while True:
        try:
            if (
                in_window(datetime.now().astimezone(), settings.timezone, settings.start_hour, settings.end_hour)
                and enough_memory(settings.min_free_mb)
                and execute_one(store, provider, settings.lease_seconds)
            ):
                continue
        except Exception:
            # Never log document text, database DSN or provider response.
            log.error("Worker unavailable; retry scheduled")
        time.sleep(settings.poll_seconds)

if __name__ == "__main__":
    run()

