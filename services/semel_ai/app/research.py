"""Bounded organization discovery. Results are not contacts, and never authorize sending."""
import urllib.parse
from datetime import timedelta
from .core import *
from . import ai

def canonical_url(url):
    try:
        p=urllib.parse.urlsplit(url)
        if p.scheme.lower() not in ("https","http") or not p.hostname or p.username or p.password: return None
        if len(url)>1500: return None
        host=p.hostname.lower()
        # Remove fragments and known marketing tracking parameters only.
        args=[(k,v) for k,v in urllib.parse.parse_qsl(p.query,keep_blank_values=True) if not k.lower().startswith("utm_") and k.lower() not in ("fbclid","gclid")]
        return urllib.parse.urlunsplit((p.scheme.lower(),p.netloc.lower(),p.path or "/",urllib.parse.urlencode(args),""))
    except (ValueError,TypeError): return None

def save_results(conn,w,query,results,plan_id=None):
    count=0
    for item in results[:12]:
        url=canonical_url(item.get("url",""))
        if not url: continue
        before=conn.execute("SELECT id FROM prospects WHERE workspace_id=? AND url=?",(w,url)).fetchone()
        conn.execute("""INSERT INTO prospects(workspace_id,plan_id,url,title,excerpt,query,created,last_seen)
            VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(workspace_id,url) DO UPDATE SET
            last_seen=excluded.last_seen,title=excluded.title,excerpt=excluded.excerpt""",
            (w,plan_id,url,str(item.get("title",""))[:300],str(item.get("excerpt",""))[:500],query,stamp(),stamp()))
        if not before: count+=1
    return count

def process_research(w):
    # Reserve the next interval before making the request, so crashes do not cause rapid repetition.
    with tx(immediate=True) as conn:
        plan=conn.execute("SELECT * FROM research_plans WHERE workspace_id=? AND active=1 AND next_run<=? ORDER BY next_run,id LIMIT 1",(w,stamp())).fetchone()
        if not plan:return
        plan=dict(plan)
        conn.execute("UPDATE research_plans SET next_run=?,last_run=?,last_error='Recherche en cours' WHERE id=?",
            (stamp(now()+timedelta(hours=plan["interval_hours"])),stamp(),plan["id"]))
    try: results=ai.search_organizations(plan["query"])
    except Exception:
        with tx() as conn:
            conn.execute("UPDATE research_plans SET last_error='Recherche indisponible. Nouvel essai au prochain intervalle.' WHERE id=?",(plan["id"],))
        return
    with tx(immediate=True) as conn:
        p=conn.execute("SELECT active FROM research_plans WHERE id=?",(plan["id"],)).fetchone()
        if not p or not p["active"]: return
        n=save_results(conn,w,plan["query"],results,plan["id"])
        conn.execute("UPDATE research_plans SET last_error=NULL WHERE id=?",(plan["id"],))
        audit(conn,w,"worker","research_completed",f"{plan['id']}: {n} nouveaux résultats")
