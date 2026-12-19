import os, time, ssl, smtplib, imaplib, logging, re, fcntl
from . import core, jobs, research, delivery
from email.message import EmailMessage
from email import policy
from email.parser import BytesParser
from email.utils import formataddr, formatdate, make_msgid, parseaddr
from .core import *

LOG=logging.getLogger("outreach.worker")
STOP_RE=re.compile(r"\b(stop|unsubscribe|désinscri\w*|désabonn\w*|ne (?:me|nous) contacte[zr]? plus|opt[ -]?out|remove me|no more emails)\b",re.I)
def send_smtp(m,config):
    if config.get("live_enabled") is not True or norm_email(config["email"])!=m["from_email"]:
        raise ValueError("Boîte d'envoi non autorisée.")
    msg=EmailMessage()
    msg["From"]=formataddr((m["from_name"],m["from_email"]))
    msg["To"]=m["email"]; msg["Subject"]=m["subject"]; msg["Date"]=formatdate(localtime=False)
    msg["Message-ID"]=m["message_id"]; msg["Reply-To"]=m["from_email"]
    if m.get("parent_message_id"):
        msg["In-Reply-To"]=m["parent_message_id"]; msg["References"]=m["parent_message_id"]
    msg.set_content(m["final_body"])
    ctx=ssl.create_default_context()
    host=config["smtp_host"]; mode=config.get("smtp_security","ssl")
    if mode=="ssl": client=smtplib.SMTP_SSL(host,int(config.get("smtp_port",465)),context=ctx,timeout=20)
    elif mode=="starttls": client=smtplib.SMTP(host,int(config.get("smtp_port",587)),timeout=20)
    else: raise ValueError("SMTP doit utiliser TLS.")
    with client as smtp:
        if mode=="starttls": smtp.ehlo(); smtp.starttls(context=ctx); smtp.ehlo()
        smtp.login(config["smtp_user"],config["smtp_password"])
        refused=smtp.send_message(msg)
        if refused: raise smtplib.SMTPRecipientsRefused(refused)
def parse_reply(raw):
    msg=BytesParser(policy=policy.default).parsebytes(raw)
    body=msg.get_body(preferencelist=("plain",))
    # Avoid storing HTML, attachments or full conversations.
    try: excerpt=(body.get_content() if body else "")[:500]
    except Exception: excerpt=""
    return {"external_id":str(msg.get("Message-ID",""))[:300],"references":re.findall(r"<[^<>\s]+>",str(msg.get("In-Reply-To",""))+" "+str(msg.get("References",""))),"sender":parseaddr(str(msg.get("From","")))[1].lower(),"subject":str(msg.get("Subject",""))[:250],"excerpt":excerpt}
def record_reply(w,reply):
    stop=bool(STOP_RE.search(reply["subject"]+" "+reply["excerpt"].split("\n>")[0]))
    with tx(immediate=True) as conn:
        # A direct STOP from a known address is honored even without reply headers.
        if stop and reply["sender"] and conn.execute("SELECT 1 FROM contacts WHERE workspace_id=? AND email=?",(w,reply["sender"])).fetchone():
            if not is_suppressed(conn,w,reply["sender"]):
                suppress(conn,w,reply["sender"],"Demande de désinscription reçue","imap")
        if not reply["external_id"] or not reply["references"]: return False
        if conn.execute("SELECT 1 FROM replies WHERE workspace_id=? AND external_id=?",(w,reply["external_id"])).fetchone(): return False
        match=None
        for ref in reversed(reply["references"][-30:]):
            match=conn.execute("SELECT m.id,m.contact_id,c.email FROM messages m JOIN contacts c ON c.id=m.contact_id WHERE m.workspace_id=? AND m.message_id=? AND c.email=?",(w,ref,reply["sender"])).fetchone()
            if match: break
        if not match: return False
        conn.execute("INSERT INTO replies(workspace_id,message_id,external_id,received,subject,excerpt,category) VALUES(?,?,?,?,?,?,?)",(w,match["id"],reply["external_id"],stamp(),reply["subject"],reply["excerpt"],"optout" if stop else "unreviewed"))
        # Any matched reply blocks pending follow-up messages to this recipient.
        conn.execute("UPDATE messages SET status='cancelled',error='Réponse reçue' WHERE workspace_id=? AND contact_id=? AND parent_id IS NOT NULL AND status IN ('queued','draft','simulated')",(w,match["contact_id"]))
        conn.execute("UPDATE draft_jobs SET status='cancelled',error='Réponse reçue' WHERE workspace_id=? AND contact_id=? AND parent_id IS NOT NULL AND status IN ('pending','generating')",(w,match["contact_id"]))
        audit(conn,w,"imap","reply_received",match["id"])
        return True
def sync_inbox(w,config):
    # Only the configured mailbox and INBOX, read-only. UID cursor is updated after each successful fetch.
    if not config.get("imap_host"): return False
    fingerprint=mailbox_fingerprint(config)
    with imaplib.IMAP4_SSL(config["imap_host"],int(config.get("imap_port",993)),ssl_context=ssl.create_default_context(),timeout=20) as imap:
        imap.login(config["imap_user"],config["imap_password"])
        status,_=imap.select("INBOX",readonly=True)
        if status!="OK": return False
        _,values=imap.response("UIDVALIDITY")
        if not values or not values[0]: return False
        validity=values[0].decode() if isinstance(values[0],bytes) else str(values[0])
        with tx() as conn: cursor=conn.execute("SELECT * FROM imap_cursor WHERE workspace_id=?",(w,)).fetchone()
        last=cursor["last_uid"] if cursor and cursor["uidvalidity"]==validity and cursor["mailbox_fingerprint"]==fingerprint else 0
        status,data=imap.uid("search",None,"UID",f"{last+1}:*")
        if status!="OK": return False
        uids=sorted(int(x) for x in data[0].split() if int(x)>last)
        # Process the whole backlog in batches; sending remains blocked until fully synchronized.
        for uid in uids[:100]:
            status,parts=imap.uid("fetch",str(uid),"(BODY.PEEK[]<0.262144>)")
            if status!="OK": return False
            raw=next((p[1] for p in parts if isinstance(p,tuple)),None)
            if raw is None: return False
            dsn=delivery.parse_dsn(raw)
            if dsn is None: record_reply(w,parse_reply(raw))
            elif dsn: delivery.record_dsn(w,dsn)
            with tx() as conn:
                conn.execute("""INSERT INTO imap_cursor(workspace_id,uidvalidity,last_uid,mailbox_fingerprint) VALUES(?,?,?,?)
                    ON CONFLICT(workspace_id) DO UPDATE SET uidvalidity=excluded.uidvalidity,last_uid=excluded.last_uid,mailbox_fingerprint=excluded.mailbox_fingerprint""",(w,validity,uid,fingerprint))
        if not uids:
            with tx() as conn:
                conn.execute("""INSERT INTO imap_cursor(workspace_id,uidvalidity,last_uid,mailbox_fingerprint) VALUES(?,?,?,?)
                    ON CONFLICT(workspace_id) DO UPDATE SET uidvalidity=excluded.uidvalidity,last_uid=excluded.last_uid,mailbox_fingerprint=excluded.mailbox_fingerprint""",(w,validity,last,fingerprint))
        return len(uids)<=100
def claim_next(w):
    with tx(immediate=True) as conn:
        space=conn.execute("SELECT dispatch_paused FROM workspaces WHERE id=?",(w,)).fetchone()
        if not space or space["dispatch_paused"]:return None
        if not dry_run():
            # A single pending ambiguous attempt blocks further sends for this workspace until operator reconciliation.
            if conn.execute("SELECT 1 FROM messages WHERE workspace_id=? AND status IN ('sending','uncertain')",(w,)).fetchone(): return None
            limit=max(1,min(int(os.getenv("DAILY_LIMIT","15")),25))
            sent=conn.execute("SELECT count(*) FROM messages WHERE workspace_id=? AND coalesce(attempted_at,sent_at)>=?",(w,stamp(now()-timedelta(hours=24)))).fetchone()[0]
            if sent>=limit: return None
            if conn.execute("SELECT 1 FROM messages WHERE workspace_id=? AND coalesce(attempted_at,sent_at)>=?",(w,stamp(now()-timedelta(seconds=60)))).fetchone(): return None
        candidate=conn.execute("""SELECT m.*,c.email,c.verified,p.status AS campaign_status, parent.message_id AS parent_message_id
        FROM messages m JOIN contacts c ON m.contact_id=c.id JOIN campaigns p ON m.campaign_id=p.id LEFT JOIN messages parent ON parent.id=m.parent_id
        WHERE m.workspace_id=? AND m.status='queued' AND m.scheduled<=? AND p.status='active' ORDER BY m.scheduled,m.id LIMIT 1""",(w,stamp())).fetchone()
        if not candidate: return None
        m=dict(candidate)
        if not m["verified"] or is_suppressed(conn,w,m["email"]) or not m["approved_by"] or not m["final_body"] or not m["from_email"]:
            conn.execute("UPDATE messages SET status='cancelled',error='Vérification finale échouée' WHERE id=?",(m["id"],)); return None
        if not authorized_approver(conn,w,m["approved_by"]):
            revoke_approvals(conn,m["approved_by"],w)
            audit(conn,w,"worker","approval_revoked",m["id"])
            return None
        if delivery_held(conn,w,m["contact_id"]):
            conn.execute("UPDATE messages SET status='cancelled',error='Avis de livraison retardée' WHERE id=?",(m["id"],)); return None
        if m["parent_id"] and conn.execute("SELECT 1 FROM replies WHERE workspace_id=? AND message_id IN (SELECT id FROM messages WHERE contact_id=? AND workspace_id=?)",(w,m["contact_id"],w)).fetchone():
            conn.execute("UPDATE messages SET status='cancelled',error='Réponse reçue' WHERE id=?",(m["id"],)); return None
        if conn.execute("SELECT 1 FROM messages WHERE workspace_id=? AND contact_id=? AND coalesce(attempted_at,sent_at)>?",(w,m["contact_id"],stamp(now()-timedelta(days=7)))).fetchone():
            conn.execute("UPDATE messages SET status='cancelled',error='Contact déjà sollicité récemment' WHERE id=?",(m["id"],)); return None
        if dry_run() or m["approval_mode"]!="live":
            conn.execute("UPDATE messages SET status='simulated' WHERE id=?",(m["id"],))
            audit(conn,w,"worker","simulated",m["id"])
            return None
        m["message_id"]=make_msgid(domain=m["from_email"].split("@")[-1])
        conn.execute("UPDATE messages SET status='sending',message_id=?,attempted_at=? WHERE id=?",(m["message_id"],stamp(),m["id"]))
        audit(conn,w,"worker","sending",m["id"])
        return m
def worker_state(w,status,note=""):
    with tx() as conn:
        conn.execute("INSERT INTO worker_state(workspace_id,updated,imap_status,note) VALUES(?,?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET updated=excluded.updated,imap_status=excluded.imap_status,note=excluded.note",(w,stamp(),status,note))
def process_workspace(w):
    cfg=mailbox(w)
    with tx() as conn:
        space=conn.execute("SELECT dispatch_paused,sender_email FROM workspaces WHERE id=?",(w,)).fetchone()
    if not space:return
    if not dry_run():
        # No live send unless mailbox explicitly enabled and inbox is reachable/current.
        if cfg.get("live_enabled") is not True:
            worker_state(w,"disabled","Boîte non autorisée pour les envois réels.");return
        try:
            if norm_email(cfg.get("email",""))!=space["sender_email"] or mailbox_conflict(w,cfg):
                worker_state(w,"error","Boîte non conforme ou partagée ; envois suspendus.");return
        except (ValueError,TypeError):
            worker_state(w,"error","Configuration IMAP invalide ; envois suspendus.");return
        try:
            if not sync_inbox(w,cfg):
                worker_state(w,"syncing","Synchronisation incomplète ; envois suspendus.");return
        except Exception:
            worker_state(w,"error","IMAP indisponible ; envois suspendus.")
            LOG.warning("IMAP indisponible pour espace %s; envoi suspendu.",w); return
        worker_state(w,"ready","Boîte synchronisée.")
        if not space["dispatch_paused"]:jobs.enqueue_followups(w)
    else: worker_state(w,"simulation","Aucun accès réseau de messagerie.")
    if space["dispatch_paused"]:
        worker_state(w,"paused","Transmissions suspendues pour cet espace.");return
    m=claim_next(w)
    if not m: return
    # Recheck suppression, pause and approval rights as near to sending as possible.
    with tx(immediate=True) as conn:
        campaign=conn.execute("SELECT status FROM campaigns WHERE id=?",(m["campaign_id"],)).fetchone()
        current=conn.execute("SELECT dispatch_paused,sender_email,sender_name,signature,language FROM workspaces WHERE id=?",(w,)).fetchone()
        if not current or current["dispatch_paused"] or current["sender_email"]!=m["from_email"] or current["sender_name"]!=m["from_name"] or final_copy(m["body"],current)!=m["final_body"]:
            conn.execute("""UPDATE messages SET status='draft',scheduled=NULL,approval_mode=NULL,final_body=NULL,from_email=NULL,
                from_name=NULL,approved_by=NULL,approved_at=NULL,message_id=NULL,attempted_at=NULL,error='Espace suspendu ou identité modifiée' WHERE id=?""",(m["id"],));return
        if not campaign or campaign["status"]!="active" or is_suppressed(conn,w,m["email"]):
            conn.execute("UPDATE messages SET status='cancelled' WHERE id=?",(m["id"],)); return
        if not authorized_approver(conn,w,m["approved_by"]):
            conn.execute("UPDATE messages SET status='draft',scheduled=NULL,approval_mode=NULL,final_body=NULL,from_email=NULL,from_name=NULL,approved_by=NULL,approved_at=NULL,message_id=NULL,error='Validation révoquée' WHERE id=?",(m["id"],));return
    try:
        send_smtp(m,cfg)
    except (smtplib.SMTPRecipientsRefused,smtplib.SMTPDataError) as exc:
        code=exc.smtp_code if isinstance(exc,smtplib.SMTPDataError) else next(iter(exc.recipients.values()),(0,b""))[0]
        if isinstance(code,int) and 400<=code<=599:
            delivery.record_smtp_rejection(w,m,code,isinstance(exc,smtplib.SMTPRecipientsRefused))
            return
        with tx() as conn:
            conn.execute("UPDATE messages SET status='uncertain',error='Réponse SMTP inattendue ; vérification requise.' WHERE id=?",(m["id"],))
            audit(conn,w,"worker","delivery_uncertain",m["id"])
        return
    except Exception:
        # Never automatically retry an ambiguous SMTP result.
        with tx() as conn:
            conn.execute("UPDATE messages SET status='uncertain',error='Vérifier manuellement les journaux SMTP avant toute action.' WHERE id=?",(m["id"],))
            audit(conn,w,"worker","delivery_uncertain",m["id"])
        LOG.warning("Envoi incertain pour message %s",m["id"])
        return
    with tx() as conn:
        conn.execute("UPDATE messages SET status='sent',sent_at=? WHERE id=?",(stamp(),m["id"]))
        audit(conn,w,"worker","smtp_accepted",m["id"])
def run_once():
    with tx() as conn: workspaces=rows(conn,"SELECT id FROM workspaces")
    for w in workspaces:
        try:
            process_workspace(w["id"])
            jobs.process_job(w["id"])
            research.process_research(w["id"])
        except Exception: LOG.exception("Erreur du travailleur pour espace %s",w["id"])
def recover_interrupted():
    # Only run while holding the exclusive worker lock.
    with tx(immediate=True) as conn:
        for m in rows(conn,"SELECT id,workspace_id FROM messages WHERE status='sending'"):
            conn.execute("UPDATE messages SET status='uncertain',error='Worker interrompu : vérifier SMTP ; aucun renvoi automatique.' WHERE id=?",(m["id"],))
            audit(conn,m["workspace_id"],"worker","recovered_uncertain",m["id"])
        conn.execute("UPDATE draft_jobs SET status='pending',started=NULL,error='Reprise après interruption' WHERE status='generating' AND attempts<3")
        conn.execute("UPDATE draft_jobs SET status='failed',error='Interruptions répétées' WHERE status='generating'")
def run_forever():
    logging.basicConfig(level=logging.INFO)
    lockpath=core.DATABASE.parent/"worker.lock"
    lockpath.parent.mkdir(parents=True,exist_ok=True)
    with lockpath.open("a") as lock:
        try: fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError: raise SystemExit("Un worker est déjà actif pour cette base.")
        recover_interrupted()
        while True:
            run_once()
            time.sleep(20)
