"""Process only structured, correlated delivery-status notifications, not guessed bounce text."""
import re
from email import policy
from email.parser import BytesParser
from .core import *

MESSAGE_ID=re.compile(r"<[^<>\s]{1,298}>")
ENHANCED=re.compile(r"[245]\.[0-9]{1,3}\.[0-9]{1,3}")

def parse_dsn(raw):
    """None means ordinary email; empty list means an incomplete/uncorrelatable DSN."""
    msg=BytesParser(policy=policy.default).parsebytes(raw)
    if msg.get_content_type()!="multipart/report" or str(msg.get_param("report-type","")).lower()!="delivery-status":
        return None
    ext=str(msg.get("Message-ID",""))
    if not MESSAGE_ID.fullmatch(ext):return []
    original_ids=set()
    status_parts=[]
    for part in msg.iter_parts():
        content_type=part.get_content_type()
        if content_type=="message/delivery-status":
            blocks=part.get_payload()
            if not isinstance(blocks,list):continue
            status_parts.extend(blocks)
            for block in blocks:
                original=str(block.get("Original-Message-ID",""))
                if MESSAGE_ID.fullmatch(original):original_ids.add(original)
        elif content_type=="message/rfc822":
            nested=part.get_payload()
            if isinstance(nested,list) and nested:
                original=str(nested[0].get("Message-ID",""))
                if MESSAGE_ID.fullmatch(original):original_ids.add(original)
        elif content_type=="text/rfc822-headers":
            try:
                headers=BytesParser(policy=policy.default).parsebytes(part.get_payload(decode=True) or b"",headersonly=True)
                original=str(headers.get("Message-ID",""))
                if MESSAGE_ID.fullmatch(original):original_ids.add(original)
            except Exception:continue
    if len(original_ids)!=1:return []
    original=next(iter(original_ids));events=[]
    for block in status_parts[:30]:
        action=str(block.get("Action","")).strip().lower()
        code=str(block.get("Status","")).strip()
        if not ENHANCED.fullmatch(code) or {"failed":"5","delayed":"4","delivered":"2"}.get(action)!=code[0]:continue
        value=str(block.get("Final-Recipient",""))
        kind,sep,address=value.partition(";")
        if not sep or kind.strip().lower()!="rfc822":continue
        try:recipient=norm_email(address)
        except ValueError:continue
        events.append({"external_id":ext,"original_id":original,"recipient":recipient,"kind":action,"status_code":code})
    return events

def cancel_followups(conn,w,cid,reason):
    conn.execute("UPDATE messages SET status='cancelled',error=? WHERE workspace_id=? AND contact_id=? AND parent_id IS NOT NULL AND status IN ('draft','queued','simulated')",(reason,w,cid))
    conn.execute("UPDATE draft_jobs SET status='cancelled',error=? WHERE workspace_id=? AND contact_id=? AND parent_id IS NOT NULL AND status IN ('pending','generating')",(reason,w,cid))

def record_dsn(w,events):
    """Correlation requires workspace, exact outgoing Message-ID and exact recipient."""
    count=0
    with tx(immediate=True) as conn:
        for e in events:
            m=conn.execute("""SELECT m.id,m.contact_id,m.status,m.sent_at,c.email
                FROM messages m JOIN contacts c ON c.id=m.contact_id
                WHERE m.workspace_id=? AND m.message_id=? AND c.email=? AND (m.sent_at IS NOT NULL OR m.status='uncertain')""",
                (w,e["original_id"],e["recipient"])).fetchone()
            if not m:continue
            added=conn.execute("""INSERT OR IGNORE INTO delivery_events(workspace_id,message_id,external_id,source,kind,status_code,received)
                VALUES(?,?,?,'dsn',?,?,?)""",(w,m["id"],e["external_id"],e["kind"],e["status_code"],stamp())).rowcount
            if not added:continue
            count+=1
            if e["kind"]=="failed":
                conn.execute("UPDATE messages SET status='bounced',error='Avis d’échec permanent corrélé' WHERE id=?",(m["id"],))
                if not is_suppressed(conn,w,m["email"]):
                    suppress(conn,w,m["email"],"Avis de non-livraison permanent","imap")
            elif e["kind"]=="delayed":
                cancel_followups(conn,w,m["contact_id"],"Avis de livraison retardée")
            # 'delivered' records an observed report only. Never imply opened/read.
            audit(conn,w,"imap","delivery_"+e["kind"],f"{m['id']}: {e['status_code']}")
    return count

def record_smtp_rejection(w,m,code,recipient_refused):
    """Definite 4xx/5xx refusals are not retried; do not confuse them with ambiguous transport errors."""
    with tx(immediate=True) as conn:
        conn.execute("UPDATE messages SET status='rejected',error=? WHERE id=?",
            ("Refus SMTP "+str(code)+" ; aucun renvoi automatique.",m["id"]))
        conn.execute("""INSERT OR IGNORE INTO delivery_events(workspace_id,message_id,external_id,source,kind,status_code,received)
            VALUES(?,?,?,'smtp','rejected',?,?)""",(w,m["id"],m["message_id"],str(code),stamp()))
        if recipient_refused and 500<=code<=599 and not is_suppressed(conn,w,m["email"]):
            suppress(conn,w,m["email"],"Refus SMTP permanent du destinataire","smtp")
        audit(conn,w,"worker","smtp_rejected",f"{m['id']}: {code}")
