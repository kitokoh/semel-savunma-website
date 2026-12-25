"""Persistent queue. PostgreSQL for deployment; SQLite for development/tests."""
from contextlib import contextmanager
import hashlib
import json
import re
import secrets
import sqlite3
import uuid
from .contracts import canonical, utc_now, NotFound, Conflict, Quota

SCHEMA = [
    """CREATE TABLE IF NOT EXISTS tenants (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, token_hash TEXT UNIQUE NOT NULL,
        daily_limit INTEGER NOT NULL CHECK(daily_limit BETWEEN 1 AND 1000),
        active INTEGER NOT NULL DEFAULT 1
    )""",
    """CREATE TABLE IF NOT EXISTS access_keys (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id),
        name TEXT NOT NULL, token_hash TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('operator','reviewer','reader')),
        active INTEGER NOT NULL DEFAULT 1, created_at BIGINT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id),
        operation TEXT NOT NULL, language TEXT NOT NULL, source TEXT NOT NULL,
        idempotency_key TEXT NOT NULL, request_hash TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('queued','running','review','approved','rejected','canceled','failed')),
        created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, available_at BIGINT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0, lease_token TEXT, lease_until BIGINT,
        result TEXT, provider TEXT, model TEXT, error TEXT,
        UNIQUE(tenant_id,idempotency_key)
    )""",
    """CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id),
        created_at BIGINT NOT NULL, action TEXT NOT NULL,
        actor TEXT NOT NULL, sequence INTEGER NOT NULL,
        UNIQUE(job_id,sequence)
    )""",
    "CREATE INDEX IF NOT EXISTS jobs_ready ON jobs(status,available_at,created_at)",
    "CREATE INDEX IF NOT EXISTS jobs_tenant ON jobs(tenant_id,created_at)",
    "CREATE INDEX IF NOT EXISTS events_job ON events(job_id,created_at)",
]

def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()

class Store:
    def __init__(self, url):
        self.url = url
        self.pg = url.startswith(("postgresql://", "postgres://"))
        if not self.pg and not url.startswith("sqlite:///"):
            raise ValueError("Expected PostgreSQL or a development SQLite file")
        if not self.pg and url[10:] == ":memory:":
            raise ValueError("Use a persistent SQLite file")

    def connect(self):
        if self.pg:
            import psycopg
            from psycopg.rows import dict_row
            return psycopg.connect(self.url, row_factory=dict_row, connect_timeout=5)
        conn = sqlite3.connect(self.url[10:], timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        return conn

    def execute(self, conn, sql, params=()):
        return conn.execute(sql.replace("?", "%s") if self.pg else sql, params)

    @contextmanager
    def transaction(self, write=False):
        conn = self.connect()
        try:
            if write and not self.pg:
                conn.execute("BEGIN IMMEDIATE")
            yield conn
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()

    def initialize(self):
        with self.transaction(write=True) as conn:
            for sql in SCHEMA:
                self.execute(conn, sql)

    def ready(self):
        with self.transaction() as conn:
            self.execute(conn, "SELECT id FROM tenants LIMIT 1").fetchall()
            self.execute(conn, "SELECT id FROM access_keys LIMIT 1").fetchall()

    def create_tenant(self, name, daily_limit=50):
        name = name.strip()
        if not 1 <= len(name) <= 120 or not 1 <= daily_limit <= 1000:
            raise ValueError("Invalid tenant name or daily limit")
        tid, token = uuid.uuid4().hex, "nv_" + secrets.token_urlsafe(32)
        with self.transaction(write=True) as conn:
            self.execute(conn, "INSERT INTO tenants(id,name,token_hash,daily_limit) VALUES(?,?,?,?)",
                         (tid, name, token_hash(token), daily_limit))
        return {"id": tid, "name": name, "token": token}

    def authenticate(self, token):
        if not isinstance(token, str) or not re.fullmatch(r"nv_[A-Za-z0-9_-]{43}", token):
            return None
        with self.transaction() as conn:
            row = self.execute(conn, "SELECT id,name,daily_limit FROM tenants WHERE token_hash=? AND active=1",
                               (token_hash(token),)).fetchone()
            if row:
                return dict(row) | {"role":"owner","actor":"tenant"}
            row = self.execute(conn, """SELECT t.id,t.name,t.daily_limit,k.role,k.id AS key_id
                FROM access_keys k JOIN tenants t ON k.tenant_id=t.id
                WHERE k.token_hash=? AND k.active=1 AND t.active=1""",
                (token_hash(token),)).fetchone()
            return dict(row) | {"actor":"key:"+row["key_id"]} if row else None

    def issue_key(self, tenant, name, role):
        name = name.strip()
        if not 1 <= len(name) <= 120 or role not in {"operator","reviewer","reader"}:
            raise ValueError("Invalid key name or role")
        kid, token = uuid.uuid4().hex, "nv_"+secrets.token_urlsafe(32)
        with self.transaction(write=True) as conn:
            if not self.execute(conn,"SELECT id FROM tenants WHERE id=? AND active=1",(tenant,)).fetchone():
                raise NotFound("tenant_not_found")
            self.execute(conn,"INSERT INTO access_keys(id,tenant_id,name,token_hash,role,created_at) VALUES(?,?,?,?,?,?)",
                         (kid,tenant,name,token_hash(token),role,utc_now()))
        return {"id":kid,"tenant_id":tenant,"name":name,"role":role,"token":token}

    def list_keys(self, tenant):
        with self.transaction() as conn:
            return [dict(row) for row in self.execute(conn,
                "SELECT id,name,role,active,created_at FROM access_keys WHERE tenant_id=? ORDER BY created_at,id",(tenant,))]

    def change_key(self, tenant, kid, rotate=False):
        token = "nv_"+secrets.token_urlsafe(32) if rotate else None
        with self.transaction(write=True) as conn:
            if rotate:
                row = self.execute(conn,"UPDATE access_keys SET token_hash=? WHERE tenant_id=? AND id=? AND active=1",
                                   (token_hash(token),tenant,kid))
            else:
                row = self.execute(conn,"UPDATE access_keys SET active=0 WHERE tenant_id=? AND id=? AND active=1",(tenant,kid))
            if row.rowcount != 1:
                raise NotFound("key_not_found")
        return {"id":kid,"token":token} if rotate else {"id":kid,"revoked":True}

    def rotate_owner(self, tenant):
        token = "nv_"+secrets.token_urlsafe(32)
        with self.transaction(write=True) as conn:
            row = self.execute(conn,"UPDATE tenants SET token_hash=? WHERE id=? AND active=1",(token_hash(token),tenant))
            if row.rowcount != 1:
                raise NotFound("tenant_not_found")
        return {"id":tenant,"token":token}

    def purge(self, tenant, days, apply=False, now=None):
        """Explicit, tenant-scoped retention of terminal jobs only."""
        if type(days) is not int or not 7 <= days <= 3650:
            raise ValueError("Retention must be 7 to 3650 days")
        now = utc_now() if now is None else now
        with self.transaction(write=apply) as conn:
            if not self.execute(conn,"SELECT id FROM tenants WHERE id=?",(tenant,)).fetchone():
                raise NotFound("tenant_not_found")
            query = """SELECT id FROM jobs WHERE tenant_id=? AND updated_at<?
                AND status IN ('approved','rejected','canceled','failed')"""
            if apply and self.pg:
                query += " FOR UPDATE"
            rows = list(self.execute(conn,query,(tenant,now-days*86400)))
            if apply:
                for row in rows:
                    self.execute(conn,"DELETE FROM events WHERE job_id=?",(row["id"],))
                    self.execute(conn,"DELETE FROM jobs WHERE tenant_id=? AND id=?",(tenant,row["id"]))
            return {"tenant_id":tenant,"eligible":len(rows),"deleted":len(rows) if apply else 0}

    def _event(self, conn, job, now, action, actor):
        seq = self.execute(conn, "SELECT COALESCE(MAX(sequence),0)+1 AS n FROM events WHERE job_id=?", (job,)).fetchone()["n"]
        self.execute(conn, "INSERT INTO events(id,job_id,created_at,action,actor,sequence) VALUES(?,?,?,?,?,?)",
                     (uuid.uuid4().hex, job, now, action, actor, seq))

    def _get(self, conn, tenant, jid, lock=False):
        suffix = " FOR UPDATE" if lock and self.pg else ""
        row = self.execute(conn, "SELECT * FROM jobs WHERE tenant_id=? AND id=?" + suffix, (tenant, jid)).fetchone()
        if not row:
            raise NotFound("job_not_found")
        return dict(row)

    @staticmethod
    def public(row):
        keys = ("id","operation","language","source","status","created_at","updated_at","available_at",
                "attempts","provider","model","error")
        result = {k: row[k] for k in keys}
        result["result"] = json.loads(row["result"]) if row["result"] else None
        return result

    def submit(self, tenant, req, now=None, actor="tenant"):
        now = utc_now() if now is None else now
        with self.transaction(write=True) as conn:
            # Serialize submissions per tenant, including quota and idempotency checks.
            suffix = " FOR UPDATE" if self.pg else ""
            account = self.execute(conn, "SELECT daily_limit,active FROM tenants WHERE id=?" + suffix, (tenant,)).fetchone()
            if not account or not account["active"]:
                raise NotFound("tenant_not_found")
            existing = self.execute(conn, "SELECT * FROM jobs WHERE tenant_id=? AND idempotency_key=?",
                                    (tenant, req.idempotency_key)).fetchone()
            if existing:
                if existing["request_hash"] != req.digest():
                    raise Conflict("idempotency_key_reused")
                return self.public(existing), False
            count = self.execute(conn, "SELECT COUNT(*) AS n FROM jobs WHERE tenant_id=? AND created_at>=?",
                                 (tenant, now - now % 86400)).fetchone()["n"]
            if count >= account["daily_limit"]:
                raise Quota("daily_quota")
            jid = uuid.uuid4().hex
            self.execute(conn, """INSERT INTO jobs(id,tenant_id,operation,language,source,idempotency_key,request_hash,
                      status,created_at,updated_at,available_at) VALUES(?,?,?,?,?,?,?,'queued',?,?,?)""",
                         (jid, tenant, req.operation, req.language, req.source, req.idempotency_key, req.digest(),
                          now, now, max(now, req.available_at or now)))
            self._event(conn, jid, now, "queued", actor)
            return self.public(self._get(conn, tenant, jid)), True

    def get(self, tenant, jid):
        with self.transaction() as conn:
            row = self._get(conn, tenant, jid)
            result = self.public(row)
            result["events"] = [dict(x) for x in self.execute(
                conn, "SELECT created_at,action,actor FROM events WHERE job_id=? ORDER BY sequence", (jid,))]
            return result

    def list(self, tenant, limit=50, offset=0):
        with self.transaction() as conn:
            rows = self.execute(conn, "SELECT * FROM jobs WHERE tenant_id=? ORDER BY created_at DESC,id LIMIT ? OFFSET ?",
                                (tenant, limit, offset))
            return [self.public(row) for row in rows]

    def claim(self, lease_seconds, now=None, max_attempts=3):
        now = utc_now() if now is None else now
        with self.transaction(write=True) as conn:
            suffix = " FOR UPDATE SKIP LOCKED" if self.pg else ""
            # Expired final attempts are explicitly failed.
            exhausted = list(self.execute(conn, """SELECT id FROM jobs WHERE status='running'
                         AND lease_until<=? AND attempts>=?""" + suffix, (now, max_attempts)))
            for row in exhausted:
                self.execute(conn, """UPDATE jobs SET status='failed',updated_at=?,error='lease_expired',
                             lease_token=NULL,lease_until=NULL WHERE id=?""", (now,row["id"]))
                self._event(conn,row["id"],now,"failed","worker")
            row = self.execute(conn, """SELECT j.* FROM jobs j JOIN tenants t ON j.tenant_id=t.id
                      WHERE t.active=1 AND j.attempts<? AND
                      ((j.status='queued' AND j.available_at<=?) OR
                       (j.status='running' AND j.lease_until<=?))
                      ORDER BY j.available_at,j.created_at,j.id LIMIT 1""" +
                      (" FOR UPDATE OF j SKIP LOCKED" if self.pg else ""),
                      (max_attempts, now, now)).fetchone()
            if not row:
                return None
            token = secrets.token_hex(24)
            self.execute(conn, """UPDATE jobs SET status='running',attempts=attempts+1,
                         lease_token=?,lease_until=?,updated_at=?,error=NULL WHERE id=?""",
                         (token, now+lease_seconds, now, row["id"]))
            self._event(conn,row["id"],now,"claimed","worker")
            return dict(row) | {"lease_token":token, "attempts":row["attempts"]+1}

    def finish(self, job, result=None, provider=None, model=None, error=None, retryable=False, now=None, max_attempts=3):
        now = utc_now() if now is None else now
        with self.transaction(write=True) as conn:
            suffix = " FOR UPDATE" if self.pg else ""
            row = self.execute(conn, """SELECT * FROM jobs WHERE id=? AND status='running'
                      AND lease_token=? AND lease_until>?""" + suffix, (job["id"],job["lease_token"],now)).fetchone()
            if not row:
                return False
            if error is None:
                status, available = "review", now
                result = canonical(result)
            else:
                status = "queued" if retryable and row["attempts"] < max_attempts else "failed"
                available, result = now + 60 * (2 ** (row["attempts"]-1)), None
            self.execute(conn, """UPDATE jobs SET status=?,available_at=?,updated_at=?,result=?,
                         provider=?,model=?,error=?,lease_token=NULL,lease_until=NULL WHERE id=?""",
                         (status,available,now,result,provider,model,error,row["id"]))
            self._event(conn,row["id"],now,status,"worker")
            return True

    def decide(self, tenant, jid, decision, now=None, actor="tenant"):
        now = utc_now() if now is None else now
        targets = {"approve": "approved", "reject": "rejected", "cancel": "canceled"}
        if decision not in targets:
            raise Conflict("invalid_decision")
        with self.transaction(write=True) as conn:
            row = self._get(conn, tenant, jid, lock=True)
            target = targets[decision]
            allowed = {"queued","running","review"} if decision == "cancel" else {"review"}
            if row["status"] == target:
                return self.public(row)
            if row["status"] not in allowed:
                raise Conflict("invalid_state_transition")
            self.execute(conn, """UPDATE jobs SET status=?,updated_at=?,lease_token=NULL,lease_until=NULL WHERE id=?""",
                         (target,now,jid))
            self._event(conn,jid,now,target,actor)
            return self.public(self._get(conn,tenant,jid))

