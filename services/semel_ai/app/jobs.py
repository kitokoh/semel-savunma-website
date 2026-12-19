from .core import *
from . import ai

def has_reply(conn,w,contact_id):
    return bool(conn.execute("SELECT 1 FROM replies r JOIN messages m ON r.message_id=m.id WHERE r.workspace_id=? AND m.contact_id=?",(w,contact_id)).fetchone())

def eligible_followup(conn,w,p):
    return bool(p and p["status"]=="sent" and not p["parent_id"] and p["sent_at"] and
        p["sent_at"]<=stamp(now()-timedelta(days=7)) and
        not has_reply(conn,w,p["contact_id"]) and not delivery_held(conn,w,p["contact_id"]) and
        not conn.execute("SELECT 1 FROM messages WHERE parent_id=?",(p["id"],)).fetchone())

def enqueue_followups(w):
    # Called only after a complete successful inbox sync in live mode.
    with tx(immediate=True) as conn:
        if conn.execute("SELECT dispatch_paused FROM workspaces WHERE id=?",(w,)).fetchone()[0]:return
        pending=conn.execute("SELECT count(*) FROM draft_jobs WHERE workspace_id=? AND status IN ('pending','generating')",(w,)).fetchone()[0]
        capacity=max(0,min(5,100-pending))
        if not capacity:return
        parents=rows(conn,"""SELECT m.* FROM messages m JOIN campaigns p ON p.id=m.campaign_id
            JOIN contacts c ON c.id=m.contact_id WHERE m.workspace_id=? AND m.status='sent'
            AND m.parent_id IS NULL AND m.sent_at<=? AND p.status='active' AND p.auto_followup=1
            AND c.verified=1 AND NOT EXISTS(SELECT 1 FROM suppression s WHERE s.workspace_id=m.workspace_id AND s.email=c.email)
            AND NOT EXISTS(SELECT 1 FROM draft_jobs j WHERE j.parent_id=m.id)
            AND NOT EXISTS(SELECT 1 FROM messages f WHERE f.parent_id=m.id)
            AND NOT EXISTS(SELECT 1 FROM replies r JOIN messages x ON x.id=r.message_id WHERE r.workspace_id=m.workspace_id AND x.contact_id=m.contact_id)
            ORDER BY m.sent_at LIMIT ?""",(w,stamp(now()-timedelta(days=7)),capacity))
        for p in parents:
            if delivery_held(conn,w,p["contact_id"]): continue
            conn.execute("INSERT INTO draft_jobs(workspace_id,campaign_id,contact_id,parent_id,created) VALUES(?,?,?,?,?)",(w,p["campaign_id"],p["contact_id"],p["id"],stamp()))
            audit(conn,w,"worker","followup_proposed",p["id"])

def process_job(w):
    with tx(immediate=True) as conn:
        job=conn.execute("""SELECT j.* FROM draft_jobs j JOIN campaigns p ON p.id=j.campaign_id
            WHERE j.workspace_id=? AND j.status='pending' AND p.status='active'
            ORDER BY j.id LIMIT 1""",(w,)).fetchone()
        if not job: return
        job=dict(job)
        c=conn.execute("SELECT * FROM contacts WHERE workspace_id=? AND id=?",(w,job["contact_id"])).fetchone()
        p=conn.execute("SELECT * FROM campaigns WHERE workspace_id=? AND id=?",(w,job["campaign_id"])).fetchone()
        ws=conn.execute("SELECT * FROM workspaces WHERE id=?",(w,)).fetchone()
        parent=conn.execute("SELECT * FROM messages WHERE workspace_id=? AND id=?",(w,job["parent_id"])).fetchone() if job["parent_id"] else None
        if not c or not p or not c["verified"] or is_suppressed(conn,w,c["email"]) or delivery_held(conn,w,c["id"]) or (job["parent_id"] and (not p["auto_followup"] or not eligible_followup(conn,w,parent))):
            conn.execute("UPDATE draft_jobs SET status='cancelled',error='Contact non admissible ou relance non autorisée.' WHERE id=?",(job["id"],)); return
        feedback=feedback_context(conn,w,p["id"])
        conn.execute("UPDATE draft_jobs SET status='generating',started=?,attempts=attempts+1 WHERE id=?",(stamp(),job["id"]))
        c,p,ws=dict(c),dict(p),dict(ws)
        parent_context={"subject":parent["subject"],"body":parent["body"]} if parent else None
    try:
        subject,body=ai.generate(ws,c,p,feedback,parent_context)
        with tx(immediate=True) as conn:
            state=conn.execute("SELECT status FROM draft_jobs WHERE id=?",(job["id"],)).fetchone()
            if not state or state["status"]!="generating": return
            current=conn.execute("SELECT verified FROM contacts WHERE workspace_id=? AND id=?",(w,c["id"])).fetchone()
            campaign=conn.execute("SELECT status,auto_followup FROM campaigns WHERE workspace_id=? AND id=?",(w,p["id"])).fetchone()
            if not current or not current["verified"] or is_suppressed(conn,w,c["email"]) or delivery_held(conn,w,c["id"]): raise ValueError("Contact exclu.")
            if not campaign or campaign["status"]!="active":
                conn.execute("UPDATE draft_jobs SET status='pending',started=NULL WHERE id=?",(job["id"],)); return
            if job["parent_id"] and (not campaign["auto_followup"] or not eligible_followup(conn,w,conn.execute("SELECT * FROM messages WHERE id=?",(job["parent_id"],)).fetchone())):
                conn.execute("UPDATE draft_jobs SET status='cancelled',error='Relance devenue inadmissible' WHERE id=?",(job["id"],));return
            mid=conn.execute("INSERT INTO messages(workspace_id,campaign_id,contact_id,parent_id,subject,body,created) VALUES(?,?,?,?,?,?,?)",(w,p["id"],c["id"],job["parent_id"],subject,body,stamp())).lastrowid
            conn.execute("UPDATE draft_jobs SET status='done',message_id=?,error=NULL WHERE id=?",(mid,job["id"]))
            audit(conn,w,"worker","batch_draft_created",mid)
    except Exception:
        with tx() as conn:
            conn.execute("UPDATE draft_jobs SET status='failed',error='IA indisponible, contact exclu ou brouillon déjà existant.' WHERE id=? AND status='generating'",(job["id"],))
