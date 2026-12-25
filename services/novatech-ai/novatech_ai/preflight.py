"""Pre-production checks for the isolated Novatech AI stack.

Read-only: inspects host resources and configuration, never starts a
container, never contacts a third party, never modifies production Docker
or routes. Returns a structured report with explicit pass/fail verdicts.
"""
import os
import shutil
from pathlib import Path

# Documented minimums for a first isolated trial (see README / OPERATIONS).
MIN_RAM_MB = 12 * 1024
MIN_DISK_GB = 15
MIN_CPUS = 2


def _meminfo(path=Path("/proc/meminfo")):
    values = {}
    try:
        for line in path.read_text().splitlines():
            if ":" in line:
                key, rest = line.split(":", 1)
                values[key] = int(rest.split()[0]) // 1024
    except (OSError, ValueError, IndexError):
        pass
    return values


def check_resources(meminfo=None, disk_free_gb=None, cpus=None):
    mem = _meminfo() if meminfo is None else meminfo
    total_mb = mem.get("MemTotal")
    available_mb = mem.get("MemAvailable")
    disk = shutil.disk_usage("/").free / (1024 ** 3) if disk_free_gb is None else disk_free_gb
    cpu_count = os.cpu_count() or 0 if cpus is None else cpus
    checks = {
        "ram_total_mb": {"value": total_mb, "minimum": MIN_RAM_MB,
                         "ok": total_mb is not None and total_mb >= MIN_RAM_MB},
        "ram_available_mb": {"value": available_mb, "minimum": MIN_RAM_MB,
                             "ok": available_mb is not None and available_mb >= MIN_RAM_MB},
        "disk_free_gb": {"value": round(disk, 1), "minimum": MIN_DISK_GB,
                         "ok": disk >= MIN_DISK_GB},
        "cpus": {"value": cpu_count, "minimum": MIN_CPUS, "ok": cpu_count >= MIN_CPUS},
    }
    return {"checks": checks, "ok": all(c["ok"] for c in checks.values())}


def check_config(env):
    """Validate the isolated test configuration without printing secrets."""
    problems = []
    password = env.get("POSTGRES_PASSWORD") or ""
    if len(password) < 32 or not password.isalnum():
        problems.append("postgres_password_weak")
    if env.get("NOVATECH_PROVIDER", "ollama") != "ollama":
        problems.append("external_provider_not_allowed_in_recette")
    if (env.get("NOVATECH_EXTERNAL_ENABLED") or "").lower() == "true":
        problems.append("external_provider_not_allowed_in_recette")
    port = env.get("NOVATECH_API_PORT", "8091")
    if not port.isdigit() or not 1024 <= int(port) <= 65535:
        problems.append("invalid_api_port")
    return {"ok": not problems, "problems": problems}


def check_backup_restore(backup_path, restore_check=None):
    """Verify a backup archive exists, is non-empty and can be restored.

    `restore_check` is an injected callable returning True when the restore
    into a disposable database succeeded. No real database is touched here.
    """
    path = Path(backup_path)
    exists = path.is_file() and path.stat().st_size > 0
    restored = bool(restore_check()) if callable(restore_check) else False
    return {"backup_exists": exists, "restore_verified": restored,
            "ok": exists and restored}


def rollback_plan():
    """Documented rollback steps for the isolated stack (no production change)."""
    return [
        "Stop only the isolated novatech-ai stack (docker compose down, keep volumes).",
        "Restore the previous image tag and the verified backup if data changed.",
        "Run init-db (idempotent) and check /health and /ready.",
        "Confirm the previous version serves /v1/capabilities and a test job.",
        "Do not touch production Docker, routes, databases or mail.",
    ]
