import os, sqlite3, hashlib, hmac, secrets, json, re, ipaddress
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from pathlib import Path

DATABASE = Path(os.getenv("DATABASE_PATH", "data/outreach.db"))
EMAIL_RE = re.compile(r"^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$")
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, superadmin INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS workspaces(id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', sender_name TEXT NOT NULL DEFAULT '', sender_email TEXT NOT NULL DEFAULT '', signature TEXT NOT NULL DEFAULT '', language TEXT NOT NULL DEFAULT 'fr', preferences TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS members(workspace_id INTEGER REFERENCES workspaces(id), user_id INTEGER REFERENCES users(id), role TEXT NOT NULL CHECK(role IN ('viewer','editor','manager')), PRIMARY KEY(workspace_id,user_id));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), email TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', organization TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', basis TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', verified INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, UNIQUE(workspace_id,email));
CREATE TABLE IF NOT EXISTS suppression(workspace_id INTEGER NOT NULL REFERENCES workspaces(id), email TEXT NOT NULL, reason TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY(workspace_id,email));
CREATE TABLE IF NOT EXISTS campaigns(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), name TEXT NOT NULL, objective TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), campaign_id INTEGER NOT NULL REFERENCES campaigns(id), contact_id INTEGER NOT NULL REFERENCES contacts(id), subject TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', scheduled TEXT, approval_mode TEXT, final_body TEXT, from_email TEXT, from_name TEXT, approved_by INTEGER REFERENCES users(id), approved_at TEXT, message_id TEXT, sent_at TEXT, error TEXT, parent_id INTEGER REFERENCES messages(id), created TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS one_initial ON messages(campaign_id,contact_id) WHERE parent_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS one_followup ON messages(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS message_queue ON messages(status,scheduled);
CREATE TABLE IF NOT EXISTS replies(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), message_id INTEGER NOT NULL REFERENCES messages(id), external_id TEXT NOT NULL, received TEXT NOT NULL, subject TEXT NOT NULL, excerpt TEXT NOT NULL, UNIQUE(workspace_id,external_id));
CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), message_id INTEGER REFERENCES messages(id), rating INTEGER NOT NULL CHECK(rating IN (-1,1)), note TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, workspace_id INTEGER REFERENCES workspaces(id), actor TEXT NOT NULL, event TEXT NOT NULL, detail TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS api_keys(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), name TEXT NOT NULL, token_hash TEXT UNIQUE NOT NULL, created TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS draft_jobs(id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id), campaign_id INTEGER NOT NULL REFERENCES campaigns(id), contact_id INTEGER NOT NULL REFERENCES contacts(id), status TEXT NOT NULL DEFAULT 'pending', message_id INTEGER REFERENCES messages(id), error TEXT, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS imap_cursor(workspace_id INTEGER PRIMARY KEY REFERENCES workspaces(id), uidvalidity TEXT NOT NULL, last_uid INTEGER NOT NULL);
"""
def now(): return datetime.now(timezone.utc)
def stamp(dt=None): return (dt or now()).astimezone(timezone.utc).isoformat(timespec="seconds")
def db():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    conn=sqlite3.connect(DATABASE,timeout=15)
    conn.row_factory=sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA busy_timeout=15000")
    return conn
@contextmanager
def tx(immediate=False):
    conn=db()
    try:
        if immediate: conn.execute("BEGIN IMMEDIATE")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally: conn.close()
SCHEMA_VERSION=4
def init_db():
    with tx() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        if conn.execute("PRAGMA user_version").fetchone()[0]>SCHEMA_VERSION:
            raise RuntimeError("Base plus récente que cette version du logiciel.")
        conn.executescript(SCHEMA)
    with tx(immediate=True) as conn:
        version=conn.execute("PRAGMA user_version").fetchone()[0]
        if version>=SCHEMA_VERSION: return
        def add_column(table,name,definition):
            if name not in {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {name} {definition}")
        add_column("campaigns","auto_followup","INTEGER NOT NULL DEFAULT 0")
        add_column("draft_jobs","parent_id","INTEGER REFERENCES messages(id)")
        add_column("draft_jobs","started","TEXT")
        add_column("draft_jobs","attempts","INTEGER NOT NULL DEFAULT 0")
        add_column("users","disabled","INTEGER NOT NULL DEFAULT 0")
        conn.execute("DROP INDEX IF EXISTS active_draft_job")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS active_initial_job ON draft_jobs(campaign_id,contact_id) WHERE parent_id IS NULL AND status IN ('pending','generating')")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS one_followup_job ON draft_jobs(parent_id) WHERE parent_id IS NOT NULL")
        conn.execute("""CREATE TABLE IF NOT EXISTS research_plans(id INTEGER PRIMARY KEY,
            workspace_id INTEGER NOT NULL REFERENCES workspaces(id), name TEXT NOT NULL, query TEXT NOT NULL,
            interval_hours INTEGER NOT NULL CHECK(interval_hours IN (24,72,168)), active INTEGER NOT NULL DEFAULT 1,
            next_run TEXT NOT NULL,last_run TEXT,last_error TEXT,created TEXT NOT NULL)""")
        conn.execute("""CREATE TABLE IF NOT EXISTS prospects(id INTEGER PRIMARY KEY,
            workspace_id INTEGER NOT NULL REFERENCES workspaces(id), plan_id INTEGER REFERENCES research_plans(id),
            url TEXT NOT NULL,title TEXT NOT NULL,excerpt TEXT NOT NULL,query TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'new',contact_id INTEGER REFERENCES contacts(id),
            created TEXT NOT NULL, last_seen TEXT NOT NULL,UNIQUE(workspace_id,url))""")
        conn.execute("""CREATE TABLE IF NOT EXISTS worker_state(workspace_id INTEGER PRIMARY KEY REFERENCES workspaces(id),
            updated TEXT NOT NULL, imap_status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '')""")
        add_column("messages","attempted_at","TEXT")
        add_column("replies","category","TEXT NOT NULL DEFAULT 'unreviewed'")
        add_column("replies","review_note","TEXT NOT NULL DEFAULT ''")
        add_column("replies","reviewed_at","TEXT")
        add_column("replies","reviewed_by","INTEGER REFERENCES users(id)")
        conn.execute("""CREATE TABLE IF NOT EXISTS delivery_events(
            id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL REFERENCES workspaces(id),
            message_id INTEGER NOT NULL REFERENCES messages(id), external_id TEXT NOT NULL,
            source TEXT NOT NULL CHECK(source IN ('dsn','smtp')), kind TEXT NOT NULL CHECK(kind IN ('failed','delayed','delivered','rejected')),
            status_code TEXT NOT NULL, received TEXT NOT NULL,
            UNIQUE(workspace_id,message_id,external_id,kind,status_code))""")
        conn.execute("CREATE INDEX IF NOT EXISTS delivery_event_message ON delivery_events(message_id,id)")
        conn.execute("CREATE INDEX IF NOT EXISTS messages_campaign ON messages(workspace_id,campaign_id)")
        add_column("users","mfa_secret","TEXT")
        add_column("users","mfa_pending_secret","TEXT")
        add_column("users","mfa_pending_expires","TEXT")
        add_column("users","mfa_last_step","INTEGER NOT NULL DEFAULT -1")
        conn.execute("""CREATE TABLE IF NOT EXISTS recovery_codes(user_id INTEGER NOT NULL REFERENCES users(id),
            code_hash TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY(user_id,code_hash))""")
        # v4: additive migration; legacy keys remain usable until reviewed/replaced.
        add_column("api_keys","scope","TEXT NOT NULL DEFAULT 'prepare'")
        add_column("api_keys","expires","TEXT")
        add_column("workspaces","dispatch_paused","INTEGER NOT NULL DEFAULT 0")
        add_column("imap_cursor","mailbox_fingerprint","TEXT")
        conn.execute("PRAGMA user_version=4")
def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def hash_password(password):
    if len(password)<12 or len(password)>256: raise ValueError("Mot de passe : 12 à 256 caractères.")
    salt=secrets.token_hex(16)
    hashed=hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=2**15,r=8,p=1,maxmem=64*1024*1024).hex()
    return salt+":"+hashed
def check_password(password, stored):
    try:
        if len(password)>256: return False
        salt, expected=stored.split(":")
        actual=hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=2**15,r=8,p=1,maxmem=64*1024*1024).hex()
        return hmac.compare_digest(actual,expected)
    except (ValueError, TypeError): return False
def norm_email(email):
    if not isinstance(email,str):raise ValueError("Adresse e-mail invalide.")
    email=email.strip().lower()
    if len(email)>254 or not EMAIL_RE.fullmatch(email) or "\n" in email or "\r" in email:
        raise ValueError("Adresse e-mail invalide.")
    return email
def rows(conn,query,args=()): return [dict(r) for r in conn.execute(query,args)]
def audit(conn,workspace,actor,event,detail=""):
    conn.execute("INSERT INTO audit(workspace_id,actor,event,detail,created) VALUES(?,?,?,?,?)",(workspace,str(actor),event,str(detail)[:1000],stamp()))
def suppress(conn,w,email,reason,actor):
    conn.execute("INSERT INTO suppression VALUES(?,?,?,?) ON CONFLICT(workspace_id,email) DO UPDATE SET reason=excluded.reason",(w,email,reason[:200],stamp()))
    conn.execute("UPDATE messages SET status='cancelled',error='Contact exclu' WHERE workspace_id=? AND contact_id IN (SELECT id FROM contacts WHERE workspace_id=? AND email=?) AND status IN ('draft','queued','simulated')",(w,w,email))
    conn.execute("UPDATE draft_jobs SET status='cancelled',error='Contact exclu' WHERE workspace_id=? AND contact_id IN (SELECT id FROM contacts WHERE workspace_id=? AND email=?) AND status IN ('pending','generating')",(w,w,email))
    audit(conn,w,actor,"suppression",email)
def is_suppressed(conn,w,email): return bool(conn.execute("SELECT 1 FROM suppression WHERE workspace_id=? AND email=?",(w,email)).fetchone())
def delivery_held(conn,w,contact_id):
    # A delay blocks any further solicitation until a correlated delivery report clears it.
    return bool(conn.execute("""SELECT 1 FROM messages m JOIN delivery_events e ON e.message_id=m.id
        WHERE m.workspace_id=? AND m.contact_id=? AND e.kind='delayed'
        AND e.id=(SELECT max(x.id) FROM delivery_events x WHERE x.message_id=m.id)""",(w,contact_id)).fetchone())
def feedback_context(conn,w,campaign_id):
    # Human-reviewed learning only. Prefer the same campaign; avoid raw incoming email bodies.
    return rows(conn,"""SELECT f.rating,f.note,CASE WHEN m.campaign_id=? THEN 'same_campaign' ELSE 'workspace' END AS scope
        FROM feedback f LEFT JOIN messages m ON m.id=f.message_id
        WHERE f.workspace_id=? AND f.note!='' AND (f.message_id IS NULL OR NOT EXISTS(
            SELECT 1 FROM feedback newer WHERE newer.workspace_id=f.workspace_id AND newer.message_id=f.message_id AND newer.id>f.id
        )) ORDER BY CASE WHEN m.campaign_id=? THEN 0 ELSE 1 END,f.id DESC LIMIT 10""",(campaign_id,w,campaign_id))
def authorized_approver(conn,w,user_id):
    if not user_id: return False
    u=conn.execute("SELECT superadmin,disabled FROM users WHERE id=?",(user_id,)).fetchone()
    if not u or u["disabled"]: return False
    return bool(u["superadmin"] or conn.execute("SELECT 1 FROM members WHERE user_id=? AND workspace_id=? AND role='manager'",(user_id,w)).fetchone())
def revoke_approvals(conn,user_id,w=None):
    sql="UPDATE messages SET status='draft',scheduled=NULL,approval_mode=NULL,final_body=NULL,from_email=NULL,from_name=NULL,approved_by=NULL,approved_at=NULL,error='Validation révoquée : changement de droits' WHERE approved_by=? AND status='queued'"
    conn.execute(sql+(" AND workspace_id=?" if w is not None else ""),(user_id,w) if w is not None else (user_id,))
def footer(language):
    if language.lower().startswith("en"): return "If you prefer not to receive further messages, reply STOP."
    if language.lower().startswith("tr"): return "Başka ileti almak istemiyorsanız STOP yazarak yanıtlayın."
    return "Si vous ne souhaitez plus recevoir nos messages, répondez STOP."
def final_copy(body,workspace):
    return body+"\n\n"+workspace["signature"]+"\n\n"+footer(workspace["language"])
def revoke_workspace_approvals(conn,w,reason):
    return conn.execute("""UPDATE messages SET status='draft',scheduled=NULL,approval_mode=NULL,final_body=NULL,
        from_email=NULL,from_name=NULL,approved_by=NULL,approved_at=NULL,error=?
        WHERE workspace_id=? AND status='queued'""",(reason,w)).rowcount
def mailbox_fingerprint(cfg):
    # UIDVALIDITY and UID are meaningful for a selected mailbox, not across accounts.
    host=cfg.get("imap_host")
    user=cfg.get("imap_user")
    if not isinstance(host,str) or not host.strip() or not isinstance(user,str) or not user.strip():
        raise ValueError("Compte IMAP incomplet.")
    port=int(cfg.get("imap_port",993))
    if not 1<=port<=65535: raise ValueError("Port IMAP invalide.")
    return digest(json.dumps([host.strip().lower().rstrip("."),port,user,"INBOX"],ensure_ascii=True))
def mailbox_config():
    # File mounted as a read-only secret: map numeric workspace IDs to accounts.
    filename=os.getenv("MAILBOX_CONFIG_FILE","")
    if not filename: return {}
    try:
        data=json.loads(Path(filename).read_text())
        return data if isinstance(data,dict) else {}
    except (OSError,ValueError,AttributeError): return {}
def mailbox(w):
    cfg=mailbox_config().get(str(w),{})
    return cfg if isinstance(cfg,dict) else {}
def mailbox_conflict(w,cfg,configs=None):
    # Distinct live workspaces must not share an inbox or sender identity.
    identity=mailbox_fingerprint(cfg)
    sender=norm_email(cfg.get("email",""))
    configs=mailbox_config() if configs is None else configs
    for other,other_cfg in configs.items():
        if str(other)==str(w) or not isinstance(other_cfg,dict) or other_cfg.get("live_enabled") is not True:continue
        try:
            if mailbox_fingerprint(other_cfg)==identity or norm_email(other_cfg.get("email",""))==sender:return True
        except (ValueError,TypeError):continue
    return False
def dry_run(): return os.getenv("SEND_MODE","simulate")!="live"
def safe_schedule(value):
    try:
        dt=datetime.fromisoformat(value.replace("Z","+00:00"))
        if dt.tzinfo is None: raise ValueError()
        if dt<now()-timedelta(minutes=2): raise ValueError()
        return stamp(dt)
    except (ValueError,AttributeError): raise ValueError("Planification invalide : date ISO avec fuseau, actuelle ou future.")
