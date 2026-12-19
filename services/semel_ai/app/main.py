import os, csv, io, secrets, time, threading, sqlite3, re
from datetime import timedelta, datetime
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException, Body, Depends
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from .core import *
from . import ai, research as discovery, analytics, mfa, pilot

@asynccontextmanager
async def lifespan(app):
    init_db()
    yield

class BodyLimit:
    def __init__(self,app,limit=1_000_000): self.app=app;self.limit=limit
    async def __call__(self,scope,receive,send):
        if scope["type"]!="http" or scope["method"] not in ("POST","PUT","PATCH","DELETE"):
            await self.app(scope,receive,send);return
        content_length=dict(scope.get("headers",[])).get(b"content-length")
        if content_length is not None:
            try: size=int(content_length)
            except ValueError:
                response=JSONResponse({"detail":"Taille invalide."},status_code=400)
                await response(scope,receive,send);return
            if size<0 or size>self.limit:
                response=JSONResponse({"detail":"Requête trop volumineuse."},status_code=413)
                await response(scope,receive,send);return
        chunks=[];size=0
        while True:
            message=await receive()
            if message["type"]=="http.disconnect":return
            if message["type"]!="http.request":continue
            chunk=message.get("body",b"");size+=len(chunk)
            if size>self.limit:
                response=JSONResponse({"detail":"Requête trop volumineuse."},status_code=413)
                await response(scope,receive,send);return
            chunks.append(chunk)
            if not message.get("more_body"):break
        body=b"".join(chunks);delivered=False
        async def replay():
            nonlocal delivered
            if not delivered:
                delivered=True
                return {"type":"http.request","body":body,"more_body":False}
            return await receive()
        await self.app(scope,replay,send)

app=FastAPI(title="AI Outreach Engine",version="0.4.0",lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url="/api/openapi.json")
app.add_middleware(BodyLimit)
app.include_router(pilot.router)
app.mount("/static",StaticFiles(directory=Path(__file__).parent/"static"),name="static")
@app.middleware("http")
async def security(request,call_next):
    response=await call_next(request)
    response.headers.update({"X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Cache-Control":"no-store","Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"})
    return response
@app.exception_handler(ValueError)
async def value_error(request,exc): return JSONResponse({"detail":str(exc)},status_code=400)
@app.exception_handler(sqlite3.IntegrityError)
async def integrity_error(request,exc): return JSONResponse({"detail":"Entrée en double ou données incompatibles."},status_code=409)
@app.get("/",include_in_schema=False)
def homepage(): return FileResponse(Path(__file__).parent/"static/index.html")
@app.get("/health")
def health():
    try:
        with tx() as conn:
            online=conn.execute("PRAGMA user_version").fetchone()[0]==SCHEMA_VERSION
            conn.execute("SELECT count(*) FROM sqlite_master").fetchone()
    except sqlite3.Error:online=False
    return JSONResponse({"status":"ok" if online else "unavailable","send_mode":"simulation" if dry_run() else "live"},status_code=200 if online else 503)

def fail(status,msg): raise HTTPException(status,msg)
def field(d,k,limit=300,required=False,default=""):
    v=d.get(k,default)
    if not isinstance(v,str): fail(422,f"{k} doit être du texte.")
    v=v.strip()
    if len(v)>limit or (required and not v): fail(422,f"{k} : valeur manquante ou trop longue (max {limit}).")
    return v
def row(conn,query,args):
    r=conn.execute(query,args).fetchone()
    if not r: fail(404,"Élément introuvable.")
    return dict(r)
def ident(d,k):
    v=d.get(k)
    if type(v)!=int or v<1: fail(422,f"{k} : identifiant invalide.")
    return v
LOGIN_ATTEMPTS={}
LOCK=threading.Lock()
def rate_limit(key,limit=8):
    with LOCK:
        t=time.monotonic()
        for key0,attempts in list(LOGIN_ATTEMPTS.items()):
            if not attempts or t-attempts[-1]>300: LOGIN_ATTEMPTS.pop(key0,None)
        attempts=LOGIN_ATTEMPTS.setdefault(key,[])
        attempts[:]=[a for a in attempts if t-a<300]
        if len(attempts)>=limit: fail(429,"Trop de tentatives. Réessaie dans cinq minutes.")
        attempts.append(t)
def require_mfa(conn,u,code,status=401):
    if not u["mfa_secret"]:return
    try:
        if not mfa.consume(conn,u,code):fail(status,"Code MFA ou code de récupération requis et valide.")
    except mfa.MFAUnavailable:fail(503,"MFA indisponible : contacte l’administrateur.")
@app.post("/api/login")
def login(request:Request,d:dict=Body(...)):
    ip=request.client.host if request.client else "unknown"
    rate_limit("ip:"+ip,15)
    email=norm_email(field(d,"email",254,True))
    rate_limit("account:"+digest(email),8)
    password=d.get("password","")
    if not isinstance(password,str) or len(password)>256: fail(422,"Mot de passe invalide.")
    with tx(immediate=True) as conn:
        u=conn.execute("SELECT * FROM users WHERE email=?",(email,)).fetchone()
        if not u or u["disabled"] or not check_password(password,u["password"]): fail(401,"Identifiants invalides.")
        require_mfa(conn,u,d.get("mfa_code"))
        token=secrets.token_urlsafe(32); csrf=secrets.token_urlsafe(32)
        conn.execute("DELETE FROM sessions WHERE expires<?",(stamp(),))
        conn.execute("INSERT INTO sessions VALUES(?,?,?,?)",(digest(token),u["id"],csrf,stamp(now()+timedelta(hours=12))))
    response=JSONResponse({"email":email,"csrf":csrf})
    response.set_cookie("outreach_session",token,httponly=True,secure=os.getenv("SECURE_COOKIE","1")=="1",samesite="strict",max_age=43200,path="/")
    return response
def actor(request:Request):
    auth=request.headers.get("authorization","")
    with tx() as conn:
        if auth.startswith("Bearer "):
            key=conn.execute("SELECT id,workspace_id,scope FROM api_keys WHERE token_hash=? AND revoked=0 AND (expires IS NULL OR expires>?)",(digest(auth[7:]),stamp())).fetchone()
            if not key: fail(401,"Clé API invalide, révoquée ou expirée.")
            rate_limit("key:"+str(key["id"]),200)
            return {"id":None,"key":key["id"],"workspace_id":key["workspace_id"],"scope":key["scope"],"actor":f"api:{key['id']}","superadmin":False}
        token=request.cookies.get("outreach_session","")
        u=conn.execute("SELECT users.id,users.email,users.superadmin,(users.mfa_secret IS NOT NULL) AS mfa_enabled,sessions.csrf FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires>? AND users.disabled=0",(digest(token),stamp())).fetchone()
        if not u: fail(401,"Connexion requise.")
        if request.method not in ("GET","HEAD","OPTIONS") and not hmac.compare_digest(request.headers.get("x-csrf-token",""),u["csrf"]):
            fail(403,"Jeton CSRF manquant ou invalide.")
        return {**dict(u),"session_hash":digest(token),"actor":f"user:{u['id']}"}
def current_actor(conn,a):
    # Repeat authorization in the same transaction that consumes it; the
    # dependency may have run before a key/session was revoked.
    if a.get("key"):
        key=conn.execute("SELECT workspace_id,scope FROM api_keys WHERE id=? AND revoked=0 AND (expires IS NULL OR expires>?)",(a["key"],stamp())).fetchone()
        if not key:fail(401,"Clé API révoquée ou expirée.")
        return dict(key)
    u=conn.execute("""SELECT u.id,u.superadmin FROM users u JOIN sessions s ON s.user_id=u.id
        WHERE u.id=? AND u.disabled=0 AND s.token_hash=? AND s.expires>?""",(a["id"],a["session_hash"],stamp())).fetchone()
    if not u:fail(401,"Session expirée ou révoquée.")
    return dict(u)
def access(conn,w,a,minimum="viewer",human=False):
    current=current_actor(conn,a)
    row(conn,"SELECT id FROM workspaces WHERE id=?",(w,))
    if a.get("key"):
        role="editor" if current["scope"]=="prepare" else "viewer"
        if human or current["workspace_id"]!=w or minimum=="manager" or (minimum=="editor" and role!="editor"): fail(403,"Action réservée à un utilisateur autorisé.")
        return role
    if current["superadmin"]: return "manager"
    r=conn.execute("SELECT role FROM members WHERE user_id=? AND workspace_id=?",(a["id"],w)).fetchone()
    levels={"viewer":0,"editor":1,"manager":2}
    if not r or levels[r["role"]]<levels[minimum]: fail(403,"Accès non autorisé.")
    return r["role"]

@app.post("/api/logout")
def logout(request:Request,a=Depends(actor)):
    if a.get("key"): fail(403,"Session utilisateur requise.")
    with tx() as conn: conn.execute("DELETE FROM sessions WHERE token_hash=?",(digest(request.cookies["outreach_session"]),))
    response=JSONResponse({"ok":True})
    response.delete_cookie("outreach_session",path="/")
    return response
@app.get("/api/me")
def me(a=Depends(actor)):
    with tx() as conn:
        current=current_actor(conn,a)
        if a.get("key"): ws=rows(conn,"SELECT id,name,? AS role FROM workspaces WHERE id=?",("editor" if current["scope"]=="prepare" else "viewer",current["workspace_id"]))
        elif a["superadmin"]: ws=rows(conn,"SELECT id,name,'manager' AS role FROM workspaces ORDER BY name")
        else: ws=rows(conn,"SELECT w.id,w.name,m.role FROM workspaces w JOIN members m ON m.workspace_id=w.id WHERE m.user_id=? ORDER BY w.name",(a["id"],))
    return {"email":a.get("email","API"),"csrf":a.get("csrf"),"superadmin":bool(a["superadmin"]),"workspaces":ws,"mfa_enabled":bool(a.get("mfa_enabled")),"mfa_available":mfa.configured(),"mode":"simulation" if dry_run() else "live"}
@app.post("/api/workspaces")
def new_workspace(d:dict=Body(...),a=Depends(actor)):
    if not a["superadmin"]: fail(403,"Administrateur global requis.")
    with tx(immediate=True) as conn:
        if not current_actor(conn,a)["superadmin"]:fail(403,"Administrateur global requis.")
        w=conn.execute("INSERT INTO workspaces(name,description) VALUES(?,?)",(field(d,"name",120,True),field(d,"description",3000))).lastrowid
        conn.execute("INSERT INTO members VALUES(?,?,?)",(w,a["id"],"manager"))
        audit(conn,w,a["actor"],"workspace_created")
        return {"id":w}
@app.get("/api/w/{w}/settings")
def settings(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        ws=row(conn,"SELECT * FROM workspaces WHERE id=?",(w,))
        return {**ws,"mailbox_configured":bool(mailbox(w).get("smtp_host")),"ai_provider":os.getenv("AI_PROVIDER","ollama"),"search_configured":bool(os.getenv("SEARXNG_URL"))}
@app.put("/api/w/{w}/settings")
def update_settings(w:int,d:dict=Body(...),a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        sender=norm_email(field(d,"sender_email",254,True))
        name=field(d,"sender_name",120,True)
        if "\n" in name or "\r" in name: fail(422,"Nom expéditeur invalide.")
        old=row(conn,"SELECT sender_name,sender_email,signature,language FROM workspaces WHERE id=?",(w,))
        signature=field(d,"signature",2000,True); language=field(d,"language",30,True,default="fr")
        conn.execute("UPDATE workspaces SET name=?,description=?,sender_name=?,sender_email=?,signature=?,language=?,preferences=? WHERE id=?",(field(d,"name",120,True),field(d,"description",3000),name,sender,signature,language,field(d,"preferences",3000),w))
        changed=(name,sender,signature,language)!=(old["sender_name"],old["sender_email"],old["signature"],old["language"])
        revoked=revoke_workspace_approvals(conn,w,"Identité ou signature modifiée : nouvelle validation nécessaire") if changed else 0
        audit(conn,w,a["actor"],"settings_updated",f"{revoked} validations révoquées")
        return {"ok":True,"revoked_approvals":revoked}
@app.put("/api/w/{w}/dispatch")
def dispatch_control(w:int,d:dict=Body(...),a=Depends(actor)):
    if type(d.get("paused")) is not bool or d.get("confirmed") is not True:fail(422,"État et confirmation explicite requis.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        conn.execute("UPDATE workspaces SET dispatch_paused=? WHERE id=?",(int(d["paused"]),w))
        revoked=revoke_workspace_approvals(conn,w,"Espace suspendu : nouvelle validation nécessaire") if d["paused"] else 0
        audit(conn,w,a["actor"],"dispatch_paused" if d["paused"] else "dispatch_resumed",revoked)
        return {"paused":d["paused"],"revoked_approvals":revoked}
@app.get("/api/w/{w}/members")
def members(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"manager",True)
        return rows(conn,"SELECT u.id,u.email,u.disabled,u.superadmin,m.role FROM members m JOIN users u ON u.id=m.user_id WHERE m.workspace_id=?",(w,))
@app.post("/api/w/{w}/members")
def invite(w:int,d:dict=Body(...),a=Depends(actor)):
    if not a["superadmin"]: fail(403,"Administrateur global requis.")
    email=norm_email(field(d,"email",254,True)); role=field(d,"role",30,True)
    if role not in ("viewer","editor","manager"): fail(422,"Rôle invalide.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        existing=conn.execute("SELECT id FROM users WHERE email=?",(email,)).fetchone()
        uid=existing["id"] if existing else conn.execute("INSERT INTO users(email,password) VALUES(?,?)",(email,hash_password(field(d,"password",256,True)))).lastrowid
        conn.execute("INSERT INTO members VALUES(?,?,?) ON CONFLICT(workspace_id,user_id) DO UPDATE SET role=excluded.role",(w,uid,role))
        if not authorized_approver(conn,w,uid): revoke_approvals(conn,uid,w)
        audit(conn,w,a["actor"],"member_updated",f"{uid}: {role}")
        return {"id":uid}
@app.get("/api/w/{w}/overview")
def overview(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return {"contacts":conn.execute("SELECT count(*) FROM contacts WHERE workspace_id=?",(w,)).fetchone()[0],"campaigns":conn.execute("SELECT count(*) FROM campaigns WHERE workspace_id=?",(w,)).fetchone()[0],"messages":rows(conn,"SELECT status,count(*) AS count FROM messages WHERE workspace_id=? GROUP BY status",(w,)),"replies":conn.execute("SELECT count(*) FROM replies WHERE workspace_id=?",(w,)).fetchone()[0],"suppressed":conn.execute("SELECT count(*) FROM suppression WHERE workspace_id=?",(w,)).fetchone()[0]}
@app.get("/api/w/{w}/contacts")
def contacts(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        items=rows(conn,"SELECT c.*, EXISTS(SELECT 1 FROM suppression s WHERE s.workspace_id=c.workspace_id AND s.email=c.email) AS suppressed FROM contacts c WHERE workspace_id=? ORDER BY id DESC LIMIT 500",(w,))
        for item in items: item["delivery_hold"]=delivery_held(conn,w,item["id"])
        return items
def insert_contact(conn,w,d,verified=False):
    email=norm_email(field(d,"email",254,True))
    source=field(d,"source",1500); basis=field(d,"basis",1500)
    if verified and not (source and basis): fail(422,"Une source et une justification documentées sont requises.")
    return conn.execute("INSERT INTO contacts(workspace_id,email,name,organization,source,basis,notes,verified,created) VALUES(?,?,?,?,?,?,?,?,?)",(w,email,field(d,"name",200),field(d,"organization",200),source,basis,field(d,"notes",1500),int(verified),stamp())).lastrowid
@app.post("/api/w/{w}/contacts")
def add_contact(w:int,d:dict=Body(...),a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"editor")
        cid=insert_contact(conn,w,d)
        audit(conn,w,a["actor"],"contact_added",cid)
        return {"id":cid}
@app.post("/api/w/{w}/contacts/import")
def import_contacts(w:int,d:dict=Body(...),a=Depends(actor)):
    data=field(d,"csv",150000,True)
    reader=csv.DictReader(io.StringIO(data))
    if not reader.fieldnames or "email" not in reader.fieldnames: fail(422,"Colonne email requise.")
    items=list(reader)
    if len(items)>100: fail(422,"100 contacts maximum par import.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor")
        added=0; duplicates=0
        for item in items:
            item={k:v or "" for k,v in item.items() if k is not None}
            email=norm_email(field(item,"email",254,True))
            if conn.execute("SELECT 1 FROM contacts WHERE workspace_id=? AND email=?",(w,email)).fetchone(): duplicates+=1; continue
            insert_contact(conn,w,item); added+=1
        audit(conn,w,a["actor"],"contacts_imported",f"{added} ajoutés")
        return {"added":added,"duplicates":duplicates}
@app.post("/api/w/{w}/contacts/{cid}/verify")
def verify_contact(w:int,cid:int,d:dict=Body(...),a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        c=row(conn,"SELECT * FROM contacts WHERE workspace_id=? AND id=?",(w,cid))
        if is_suppressed(conn,w,c["email"]): fail(409,"Contact exclu.")
        source=field(d,"source",1500,True); basis=field(d,"basis",1500,True)
        if d.get("confirmed") is not True: fail(422,"Attestation explicite requise.")
        conn.execute("UPDATE contacts SET source=?,basis=?,verified=1 WHERE id=?",(source,basis,cid))
        audit(conn,w,a["actor"],"contact_verified",cid)
        return {"ok":True}
@app.post("/api/w/{w}/suppress")
def unsubscribe(w:int,d:dict=Body(...),a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        suppress(conn,w,norm_email(field(d,"email",254,True)),field(d,"reason",200,True),a["actor"])
        return {"ok":True}
@app.get("/api/w/{w}/suppression")
def exclusions(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"manager",True)
        return rows(conn,"SELECT email,reason,created FROM suppression WHERE workspace_id=? ORDER BY created DESC LIMIT 500",(w,))
@app.get("/api/w/{w}/campaigns")
def campaigns(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"SELECT c.*,(SELECT count(*) FROM messages m WHERE m.campaign_id=c.id) AS message_count FROM campaigns c WHERE workspace_id=? ORDER BY id DESC LIMIT 200",(w,))
@app.post("/api/w/{w}/campaigns")
def add_campaign(w:int,d:dict=Body(...),a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"editor")
        cid=conn.execute("INSERT INTO campaigns(workspace_id,name,objective,created) VALUES(?,?,?,?)",(w,field(d,"name",150,True),field(d,"objective",4000,True),stamp())).lastrowid
        audit(conn,w,a["actor"],"campaign_created",cid)
        return {"id":cid}
@app.post("/api/w/{w}/campaigns/{cid}/status")
def campaign_status(w:int,cid:int,d:dict=Body(...),a=Depends(actor)):
    status=field(d,"status",30,True)
    if status not in ("paused","active"): fail(422,"Statut invalide.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        row(conn,"SELECT id FROM campaigns WHERE workspace_id=? AND id=?",(w,cid))
        conn.execute("UPDATE campaigns SET status=? WHERE id=?",(status,cid))
        audit(conn,w,a["actor"],"campaign_"+status,cid)
        return {"ok":True}
@app.get("/api/w/{w}/messages")
def messages(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"SELECT m.*, c.email,c.name AS contact_name,c.organization, p.name AS campaign_name FROM messages m JOIN contacts c ON c.id=m.contact_id JOIN campaigns p ON p.id=m.campaign_id WHERE m.workspace_id=? ORDER BY m.id DESC LIMIT 500",(w,))
def validate_copy(subject,body):
    if not subject or not body or "\r" in subject or "\n" in subject: fail(422,"Objet et message nécessaires ; objet sur une ligne.")
def validate_target(conn,w,campaign_id,contact_id,parent_id=None):
    c=row(conn,"SELECT * FROM contacts WHERE workspace_id=? AND id=?",(w,contact_id))
    p=row(conn,"SELECT * FROM campaigns WHERE workspace_id=? AND id=?",(w,campaign_id))
    if not c["verified"] or is_suppressed(conn,w,c["email"]): fail(409,"Contact non vérifié ou exclu.")
    if delivery_held(conn,w,c["id"]): fail(409,"Livraison précédente retardée ; contact suspendu.")
    parent=None
    if parent_id:
        parent=row(conn,"SELECT * FROM messages WHERE workspace_id=? AND id=? AND contact_id=? AND campaign_id=?",(w,parent_id,contact_id,campaign_id))
        if parent["status"]!="sent" or parent["parent_id"] or not parent["sent_at"] or parent["sent_at"]>stamp(now()-timedelta(days=7)): fail(409,"Une relance unique est possible au moins sept jours après l'envoi initial.")
        if conn.execute("SELECT 1 FROM replies r JOIN messages m ON r.message_id=m.id WHERE r.workspace_id=? AND m.contact_id=?",(w,contact_id)).fetchone(): fail(409,"Une réponse existe ; relance bloquée.")
    return c,p,parent
@app.post("/api/w/{w}/messages")
def create_message(w:int,d:dict=Body(...),a=Depends(actor)):
    campaign_id=ident(d,"campaign_id"); contact_id=ident(d,"contact_id")
    parent_id=ident(d,"parent_id") if d.get("parent_id") is not None else None
    with tx() as conn:
        access(conn,w,a,"editor")
        c,p,parent=validate_target(conn,w,campaign_id,contact_id,parent_id)
        ws=row(conn,"SELECT * FROM workspaces WHERE id=?",(w,))
        feedback=feedback_context(conn,w,campaign_id)
    if d.get("generate") is True:
        rate_limit("generation:"+str(w),10)
        try: subject,body=ai.generate(ws,c,p,feedback,{"subject":parent["subject"],"body":parent["body"]} if parent else None)
        except Exception: fail(502,"IA indisponible ou réponse invalide. Vérifie Ollama et le modèle, ou rédige manuellement.")
    else: subject=field(d,"subject",200,True); body=field(d,"body",8000,True)
    validate_copy(subject,body)
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor")
        validate_target(conn,w,campaign_id,contact_id,parent_id)
        mid=conn.execute("INSERT INTO messages(workspace_id,campaign_id,contact_id,subject,body,parent_id,created) VALUES(?,?,?,?,?,?,?)",(w,campaign_id,contact_id,subject,body,parent_id,stamp())).lastrowid
        audit(conn,w,a["actor"],"draft_created",mid)
        return {"id":mid,"subject":subject,"body":body}
@app.put("/api/w/{w}/messages/{mid}")
def edit_message(w:int,mid:int,d:dict=Body(...),a=Depends(actor)):
    subject=field(d,"subject",200,True); body=field(d,"body",8000,True)
    validate_copy(subject,body)
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor")
        m=row(conn,"SELECT status FROM messages WHERE workspace_id=? AND id=?",(w,mid))
        if m["status"]!="draft": fail(409,"Seuls les brouillons sont modifiables.")
        conn.execute("UPDATE messages SET subject=?,body=? WHERE id=?",(subject,body,mid))
        audit(conn,w,a["actor"],"draft_edited",mid)
        return {"ok":True}
def assert_approval_mode(d):
    if d.get("confirmed") is not True: fail(422,"Validation explicite requise.")
    if d.get("reviewed_mode") != ("simulation" if dry_run() else "live"): fail(409,"Le mode d’envoi a changé ; recharge l’interface.")
def approve_one(conn,w,mid,d,a):
    scheduled=safe_schedule(field(d,"scheduled",60,True))
    if d.get("confirmed") is not True: fail(422,"Validation individuelle requise.")
    m=row(conn,"SELECT * FROM messages WHERE workspace_id=? AND id=?",(w,mid))
    if m["status"]!="draft": fail(409,"Brouillon requis.")
    c,p,parent=validate_target(conn,w,m["campaign_id"],m["contact_id"],m["parent_id"])
    ws=row(conn,"SELECT * FROM workspaces WHERE id=?",(w,))
    if ws["dispatch_paused"]:fail(409,"Les transmissions de cet espace sont suspendues.")
    if not ws["sender_email"] or not ws["signature"]: fail(409,"Configure d'abord l'expéditeur et la signature.")
    final=final_copy(m["body"],ws)
    if d.get("reviewed_body")!=final or d.get("reviewed_subject")!=m["subject"] or d.get("reviewed_sender")!=ws["sender_email"] or d.get("reviewed_sender_name")!=ws["sender_name"] or d.get("reviewed_recipient")!=c["email"]:
        fail(409,"Le contenu, le destinataire ou l'expéditeur a changé ; vérifie à nouveau l'aperçu.")
    conn.execute("UPDATE messages SET status='queued',scheduled=?,approval_mode=?,final_body=?,from_email=?,from_name=?,approved_by=?,approved_at=?,error=NULL WHERE id=?",(scheduled,"simulate" if dry_run() else "live",final,ws["sender_email"],ws["sender_name"],a["id"],stamp(),mid))
    audit(conn,w,a["actor"],"approved",mid)
    return c["id"]
@app.post("/api/w/{w}/messages/{mid}/approve")
def approve(w:int,mid:int,d:dict=Body(...),a=Depends(actor)):
    assert_approval_mode(d)
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        approve_one(conn,w,mid,d,a)
        return {"ok":True}
@app.post("/api/w/{w}/approvals/batch")
def approve_batch(w:int,d:dict=Body(...),a=Depends(actor)):
    assert_approval_mode(d)
    items=d.get("items")
    if not isinstance(items,list) or not 1<=len(items)<=10 or any(not isinstance(item,dict) for item in items):fail(422,"Maximum dix messages par lot.")
    ids=[ident(item,"message_id") for item in items]
    if len(set(ids))!=len(ids):fail(422,"Un message figure deux fois.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        contacts=set()
        for mid,item in zip(ids,items):
            cid=approve_one(conn,w,mid,item,a)
            if cid in contacts:fail(409,"Un seul message par destinataire dans un lot.")
            contacts.add(cid)
        audit(conn,w,a["actor"],"batch_approved",len(ids))
        return {"ok":True,"approved":len(ids)}
@app.post("/api/w/{w}/messages/{mid}/cancel")
def cancel(w:int,mid:int,a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        r=row(conn,"SELECT status FROM messages WHERE workspace_id=? AND id=?",(w,mid))
        if r["status"] not in ("draft","queued","simulated"): fail(409,"Message déjà traité ou en cours.")
        conn.execute("UPDATE messages SET status='cancelled' WHERE id=?",(mid,))
        audit(conn,w,a["actor"],"cancelled",mid)
        return {"ok":True}
@app.post("/api/w/{w}/messages/{mid}/reset")
def reset(w:int,mid:int,a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        r=row(conn,"SELECT status FROM messages WHERE workspace_id=? AND id=?",(w,mid))
        if r["status"]!="simulated": fail(409,"Seuls les messages simulés peuvent revenir en brouillon.")
        conn.execute("UPDATE messages SET status='draft',scheduled=NULL,approval_mode=NULL,approved_by=NULL,approved_at=NULL,final_body=NULL,from_email=NULL,from_name=NULL WHERE id=?",(mid,))
        audit(conn,w,a["actor"],"simulation_reset",mid)
        return {"ok":True}
@app.get("/api/w/{w}/messages/{mid}/preview")
def preview(w:int,mid:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        m=row(conn,"SELECT * FROM messages WHERE workspace_id=? AND id=?",(w,mid))
        ws=row(conn,"SELECT * FROM workspaces WHERE id=?",(w,))
        recipient=row(conn,"SELECT email FROM contacts WHERE workspace_id=? AND id=?",(w,m["contact_id"]))["email"]
        return {"subject":m["subject"],"body":m["final_body"] or final_copy(m["body"],ws),"sender":m["from_email"] or ws["sender_email"],"sender_name":m["from_name"] or ws["sender_name"],"recipient":recipient}
@app.get("/api/w/{w}/replies")
def replies(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"SELECT r.*,c.email FROM replies r JOIN messages m ON m.id=r.message_id JOIN contacts c ON c.id=m.contact_id WHERE r.workspace_id=? ORDER BY r.id DESC LIMIT 200",(w,))
@app.post("/api/w/{w}/feedback")
def feedback(w:int,d:dict=Body(...),a=Depends(actor)):
    mid=ident(d,"message_id"); rating=d.get("rating")
    if type(rating)!=int or rating not in (-1,1): fail(422,"Évaluation invalide.")
    with tx() as conn:
        access(conn,w,a,"manager",True)
        row(conn,"SELECT id FROM messages WHERE workspace_id=? AND id=?",(w,mid))
        conn.execute("INSERT INTO feedback(workspace_id,message_id,rating,note,created) VALUES(?,?,?,?,?)",(w,mid,rating,field(d,"note",500,True),stamp()))
        audit(conn,w,a["actor"],"feedback_added",mid)
        return {"ok":True}
@app.post("/api/w/{w}/research")
def research(w:int,d:dict=Body(...),a=Depends(actor)):
    q=field(d,"query",250,True)
    with tx() as conn: access(conn,w,a,"editor")
    rate_limit("research:"+str(w),6)
    try: result=ai.search_organizations(q)
    except ValueError as e: fail(503,str(e))
    except Exception: fail(502,"Recherche indisponible.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor")
        discovery.save_results(conn,w,q,result)
    return result
@app.get("/api/w/{w}/audit")
def events(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"manager",True)
        return rows(conn,"SELECT actor,event,detail,created FROM audit WHERE workspace_id=? ORDER BY id DESC LIMIT 200",(w,))
@app.get("/api/w/{w}/keys")
def keys(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"manager",True)
        return rows(conn,"SELECT id,name,created,revoked,scope,expires,(expires IS NOT NULL AND expires<=?) AS expired FROM api_keys WHERE workspace_id=? ORDER BY id DESC",(stamp(),w))
@app.post("/api/w/{w}/keys")
def key_create(w:int,d:dict=Body(...),a=Depends(actor)):
    token="aoe_"+secrets.token_urlsafe(32)
    scope=d.get("scope","prepare"); days=d.get("valid_days",90)
    if scope not in ("read","prepare") or type(days)!=int or not 1<=days<=365:fail(422,"Portée read/prepare et durée de 1 à 365 jours requises.")
    expires=stamp(now()+timedelta(days=days))
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        kid=conn.execute("INSERT INTO api_keys(workspace_id,name,token_hash,created,scope,expires) VALUES(?,?,?,?,?,?)",(w,field(d,"name",100,True),digest(token),stamp(),scope,expires)).lastrowid
        audit(conn,w,a["actor"],"key_created",f"{kid}: {scope}")
        return {"id":kid,"token":token,"scope":scope,"expires":expires}
@app.post("/api/w/{w}/keys/{kid}/revoke")
def key_revoke(w:int,kid:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"manager",True)
        row(conn,"SELECT id FROM api_keys WHERE workspace_id=? AND id=?",(w,kid))
        conn.execute("UPDATE api_keys SET revoked=1 WHERE id=?",(kid,))
        audit(conn,w,a["actor"],"key_revoked",kid)
        return {"ok":True}

@app.get("/api/w/{w}/draft-jobs")
def draft_jobs(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"SELECT j.*,c.email,p.name AS campaign_name FROM draft_jobs j JOIN contacts c ON c.id=j.contact_id JOIN campaigns p ON p.id=j.campaign_id WHERE j.workspace_id=? ORDER BY j.id DESC LIMIT 100",(w,))
@app.post("/api/w/{w}/draft-jobs")
def create_jobs(w:int,d:dict=Body(...),a=Depends(actor)):
    cid=ident(d,"campaign_id")
    ids=d.get("contact_ids")
    if not isinstance(ids,list) or not 1<=len(ids)<=10 or any(type(i)!=int or i<1 for i in ids): fail(422,"Sélectionne entre 1 et 10 contacts vérifiés.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor")
        created=0; skipped=0
        for contact_id in set(ids):
            validate_target(conn,w,cid,contact_id)
            if conn.execute("SELECT 1 FROM messages WHERE campaign_id=? AND contact_id=? AND parent_id IS NULL",(cid,contact_id)).fetchone() or conn.execute("SELECT 1 FROM draft_jobs WHERE campaign_id=? AND contact_id=? AND parent_id IS NULL AND status IN ('pending','generating')",(cid,contact_id)).fetchone():
                skipped+=1; continue
            if conn.execute("SELECT count(*) FROM draft_jobs WHERE workspace_id=? AND status IN ('pending','generating')",(w,)).fetchone()[0]>=100:fail(429,"File IA pleine : attendre le traitement des tâches.")
            conn.execute("INSERT INTO draft_jobs(workspace_id,campaign_id,contact_id,created) VALUES(?,?,?,?)",(w,cid,contact_id,stamp()))
            created+=1
        audit(conn,w,a["actor"],"draft_jobs_created",created)
        return {"created":created,"skipped":skipped}
@app.post("/api/w/{w}/messages/{mid}/reconcile")
def reconcile(w:int,mid:int,d:dict=Body(...),a=Depends(actor)):
    result=field(d,"result",20,True)
    note=field(d,"note",500,True)
    if result not in ("sent","cancelled") or d.get("confirmed") is not True: fail(422,"Vérification manuelle requise.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        m=row(conn,"SELECT status FROM messages WHERE workspace_id=? AND id=?",(w,mid))
        if m["status"]!="uncertain": fail(409,"Seul un incident incertain peut être résolu. Arrête puis redémarre le worker après une interruption.")
        conn.execute("UPDATE messages SET status=?,sent_at=?,error=? WHERE id=?",(result,stamp() if result=="sent" else None,"Résolution manuelle : "+note,mid))
        audit(conn,w,a["actor"],"reconciled",f"{mid}: {result}; {note}")
        return {"ok":True}

@app.post("/api/account/password")
def change_password(d:dict=Body(...),a=Depends(actor)):
    if a.get("key"): fail(403,"Session humaine nécessaire.")
    old=d.get("current_password"); new=d.get("new_password")
    if not isinstance(old,str) or not isinstance(new,str) or len(old)>256: fail(422,"Mot de passe invalide.")
    rate_limit("password:"+str(a["id"]),6)
    with tx(immediate=True) as conn:
        current_actor(conn,a)
        u=row(conn,"SELECT * FROM users WHERE id=? AND disabled=0",(a["id"],))
        if not check_password(old,u["password"]): fail(403,"Mot de passe actuel incorrect.")
        if check_password(new,u["password"]): fail(422,"Choisis un nouveau mot de passe.")
        require_mfa(conn,u,d.get("mfa_code"),403)
        conn.execute("UPDATE users SET password=?,mfa_pending_secret=NULL,mfa_pending_expires=NULL WHERE id=?",(hash_password(new),a["id"]))
        conn.execute("DELETE FROM sessions WHERE user_id=?",(a["id"],))
        revoke_approvals(conn,a["id"])
        audit(conn,None,a["actor"],"password_changed")
    response=JSONResponse({"ok":True})
    response.delete_cookie("outreach_session",path="/")
    return response

@app.delete("/api/w/{w}/members/{uid}")
def remove_member(w:int,uid:int,a=Depends(actor)):
    if not a["superadmin"]: fail(403,"Administrateur global requis.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        row(conn,"SELECT user_id FROM members WHERE workspace_id=? AND user_id=?",(w,uid))
        if row(conn,"SELECT superadmin FROM users WHERE id=?",(uid,))["superadmin"]: fail(409,"Un administrateur global conserve ses droits.")
        conn.execute("DELETE FROM members WHERE workspace_id=? AND user_id=?",(w,uid))
        revoke_approvals(conn,uid,w)
        audit(conn,w,a["actor"],"member_removed",uid)
    return {"ok":True}

@app.post("/api/users/{uid}/disable")
def disable_user(uid:int,d:dict=Body(...),a=Depends(actor)):
    if not a["superadmin"]: fail(403,"Administrateur global requis.")
    if type(d.get("disabled")) is not bool: fail(422,"État requis.")
    with tx(immediate=True) as conn:
        if not current_actor(conn,a)["superadmin"]:fail(403,"Administrateur global requis.")
        u=row(conn,"SELECT superadmin FROM users WHERE id=?",(uid,))
        if u["superadmin"]: fail(409,"Compte administrateur global protégé.")
        conn.execute("UPDATE users SET disabled=? WHERE id=?",(int(d["disabled"]),uid))
        conn.execute("DELETE FROM sessions WHERE user_id=?",(uid,))
        if d["disabled"]: revoke_approvals(conn,uid)
        for m in rows(conn,"SELECT workspace_id FROM members WHERE user_id=?",(uid,)):
            audit(conn,m["workspace_id"],a["actor"],"user_disabled" if d["disabled"] else "user_enabled",uid)
    return {"ok":True}

@app.put("/api/w/{w}/campaigns/{cid}/automation")
def campaign_automation(w:int,cid:int,d:dict=Body(...),a=Depends(actor)):
    if type(d.get("auto_followup")) is not bool: fail(422,"État requis.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        row(conn,"SELECT id FROM campaigns WHERE workspace_id=? AND id=?",(w,cid))
        conn.execute("UPDATE campaigns SET auto_followup=? WHERE id=?",(int(d["auto_followup"]),cid))
        if not d["auto_followup"]:
            conn.execute("UPDATE draft_jobs SET status='cancelled',error='Relance automatique désactivée' WHERE campaign_id=? AND parent_id IS NOT NULL AND status IN ('pending','generating')",(cid,))
        audit(conn,w,a["actor"],"followup_automation_changed",f"{cid}: {d['auto_followup']}")
    return {"ok":True}

@app.get("/api/w/{w}/prospects")
def prospects(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"SELECT * FROM prospects WHERE workspace_id=? ORDER BY last_seen DESC,id DESC LIMIT 300",(w,))

@app.post("/api/w/{w}/prospects/{pid}/archive")
def archive_prospect(w:int,pid:int,a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor")
        row(conn,"SELECT id FROM prospects WHERE workspace_id=? AND id=?",(w,pid))
        conn.execute("UPDATE prospects SET status='archived' WHERE id=?",(pid,))
        audit(conn,w,a["actor"],"prospect_archived",pid)
    return {"ok":True}

@app.post("/api/w/{w}/prospects/{pid}/contact")
def prospect_contact(w:int,pid:int,d:dict=Body(...),a=Depends(actor)):
    # The organization research result never establishes permission or a valid email.
    with tx(immediate=True) as conn:
        access(conn,w,a,"editor",True)
        p=row(conn,"SELECT * FROM prospects WHERE workspace_id=? AND id=?",(w,pid))
        if p["status"]!="new": fail(409,"Résultat déjà traité.")
        email=norm_email(field(d,"email",254,True))
        if is_suppressed(conn,w,email): fail(409,"Adresse exclue.")
        if d.get("confirmed_source") is not True: fail(422,"Confirme que l’adresse professionnelle a une source vérifiée.")
        source=field(d,"source",1500,True)
        existing=conn.execute("SELECT id FROM contacts WHERE workspace_id=? AND email=?",(w,email)).fetchone()
        if existing: cid=existing["id"]
        else: cid=insert_contact(conn,w,{"email":email,"organization":field(d,"organization",200,True),"name":field(d,"name",200),"source":source,"basis":field(d,"basis",1500),"notes":field(d,"notes",1500)})
        conn.execute("UPDATE prospects SET status='converted',contact_id=? WHERE id=?",(cid,pid))
        audit(conn,w,a["actor"],"prospect_contact_pending_verification",cid)
        return {"id":cid}

@app.get("/api/w/{w}/research-plans")
def research_plans(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"SELECT * FROM research_plans WHERE workspace_id=? ORDER BY id DESC",(w,))

@app.post("/api/w/{w}/research-plans")
def add_research_plan(w:int,d:dict=Body(...),a=Depends(actor)):
    interval=d.get("interval_hours")
    if type(interval)!=int or interval not in (24,72,168): fail(422,"Fréquence autorisée : 24, 72 ou 168 heures.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        if conn.execute("SELECT count(*) FROM research_plans WHERE workspace_id=?",(w,)).fetchone()[0]>=5: fail(409,"Cinq plans maximum par espace.")
        pid=conn.execute("INSERT INTO research_plans(workspace_id,name,query,interval_hours,next_run,created) VALUES(?,?,?,?,?,?)",(w,field(d,"name",100,True),field(d,"query",250,True),interval,stamp(),stamp())).lastrowid
        audit(conn,w,a["actor"],"research_plan_created",pid)
        return {"id":pid}

@app.put("/api/w/{w}/research-plans/{pid}")
def change_research_plan(w:int,pid:int,d:dict=Body(...),a=Depends(actor)):
    if type(d.get("active")) is not bool: fail(422,"État actif requis.")
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        row(conn,"SELECT id FROM research_plans WHERE workspace_id=? AND id=?",(w,pid))
        conn.execute("UPDATE research_plans SET active=? WHERE id=?",(int(d["active"]),pid))
        audit(conn,w,a["actor"],"research_plan_status",f"{pid}: {d['active']}")
    return {"ok":True}

@app.get("/api/w/{w}/worker-status")
def worker_status(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        state=conn.execute("SELECT * FROM worker_state WHERE workspace_id=?",(w,)).fetchone()
        return dict(state) if state else {"updated":None,"imap_status":"unknown","note":"Le worker n’a pas encore traité cet espace."}

@app.post("/api/w/{w}/draft-jobs/{jid}/cancel")
def cancel_job(w:int,jid:int,a=Depends(actor)):
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        j=row(conn,"SELECT status FROM draft_jobs WHERE workspace_id=? AND id=?",(w,jid))
        if j["status"] not in ("pending","generating"): fail(409,"Tâche déjà traitée.")
        conn.execute("UPDATE draft_jobs SET status='cancelled',error='Annulation manuelle' WHERE id=?",(jid,))
        audit(conn,w,a["actor"],"draft_job_cancelled",jid)
    return {"ok":True}

@app.get("/api/w/{w}/analytics")
def analytics_dashboard(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return analytics.campaign_metrics(conn,w)

@app.get("/api/w/{w}/delivery-events")
def delivery_events(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a)
        return rows(conn,"""SELECT e.id,e.message_id,e.source,e.kind,e.status_code,e.received,c.email,p.name AS campaign_name
           FROM delivery_events e JOIN messages m ON m.id=e.message_id
           JOIN contacts c ON c.id=m.contact_id JOIN campaigns p ON p.id=m.campaign_id
           WHERE e.workspace_id=? ORDER BY e.id DESC LIMIT 300""",(w,))

@app.put("/api/w/{w}/replies/{rid}/review")
def review_reply(w:int,rid:int,d:dict=Body(...),a=Depends(actor)):
    category=field(d,"category",30,True)
    if category not in ("interested","not_interested","neutral","optout","unreviewed"):fail(422,"Catégorie inconnue.")
    note=field(d,"note",500)
    with tx(immediate=True) as conn:
        access(conn,w,a,"manager",True)
        reply=row(conn,"""SELECT r.id,r.category,c.email FROM replies r JOIN messages m ON m.id=r.message_id
            JOIN contacts c ON c.id=m.contact_id WHERE r.workspace_id=? AND r.id=?""",(w,rid))
        if reply["category"]=="optout" and category!="optout":fail(409,"Une désinscription ne peut pas être requalifiée.")
        conn.execute("UPDATE replies SET category=?,review_note=?,reviewed_at=?,reviewed_by=? WHERE id=?",(category,note,stamp(),a["id"],rid))
        if category=="optout" and not is_suppressed(conn,w,reply["email"]):
            suppress(conn,w,reply["email"],"Désinscription qualifiée manuellement",a["actor"])
        audit(conn,w,a["actor"],"reply_reviewed",f"{rid}: {category}")
        return {"ok":True}

@app.get("/api/w/{w}/feedback")
def feedback_history(w:int,a=Depends(actor)):
    with tx() as conn:
        access(conn,w,a,"manager",True)
        return rows(conn,"""SELECT f.id,f.rating,f.note,f.created,m.subject,p.name AS campaign_name
            FROM feedback f LEFT JOIN messages m ON m.id=f.message_id LEFT JOIN campaigns p ON p.id=m.campaign_id
            WHERE f.workspace_id=? ORDER BY f.id DESC LIMIT 100""",(w,))

@app.post("/api/account/mfa/setup")
def mfa_setup(d:dict=Body(...),a=Depends(actor)):
    if a.get("key"):fail(403,"Session humaine nécessaire.")
    rate_limit("mfa_setup:"+str(a["id"]),6)
    password=d.get("current_password")
    if not isinstance(password,str) or len(password)>256:fail(422,"Mot de passe invalide.")
    with tx(immediate=True) as conn:
        current_actor(conn,a)
        u=row(conn,"SELECT * FROM users WHERE id=? AND disabled=0",(a["id"],))
        if not check_password(password,u["password"]):fail(403,"Mot de passe actuel incorrect.")
        if u["mfa_secret"]:fail(409,"MFA déjà activée.")
        secret=mfa.new_secret()
        try:encrypted=mfa.encrypt(secret)
        except mfa.MFAUnavailable:fail(503,"Configure la clé MFA du serveur.")
        conn.execute("UPDATE users SET mfa_pending_secret=?,mfa_pending_expires=? WHERE id=?",(encrypted,stamp(now()+timedelta(minutes=10)),u["id"]))
        return {"secret":secret,"account":u["email"],"issuer":"AI Outreach Engine","expires_in":600}

@app.post("/api/account/mfa/confirm")
def mfa_confirm(d:dict=Body(...),a=Depends(actor)):
    if a.get("key"):fail(403,"Session humaine nécessaire.")
    rate_limit("mfa_confirm:"+str(a["id"]),6)
    with tx(immediate=True) as conn:
        current_actor(conn,a)
        u=row(conn,"SELECT * FROM users WHERE id=? AND disabled=0",(a["id"],))
        if u["mfa_secret"] or not u["mfa_pending_secret"] or not u["mfa_pending_expires"] or u["mfa_pending_expires"]<stamp():
            fail(409,"Inscription MFA expirée ou indisponible.")
        try:step=mfa.accepted_step(mfa.decrypt(u["mfa_pending_secret"]),d.get("code"))
        except mfa.MFAUnavailable:fail(503,"MFA indisponible.")
        if step is None:fail(422,"Code invalide.")
        conn.execute("UPDATE users SET mfa_secret=mfa_pending_secret,mfa_pending_secret=NULL,mfa_pending_expires=NULL,mfa_last_step=? WHERE id=?",(step,u["id"]))
        codes=mfa.issue_recovery(conn,u["id"])
        conn.execute("DELETE FROM sessions WHERE user_id=?",(u["id"],))
        revoke_approvals(conn,u["id"])
        audit(conn,None,a["actor"],"mfa_enabled")
    response=JSONResponse({"ok":True,"recovery_codes":codes})
    response.delete_cookie("outreach_session",path="/")
    return response

@app.post("/api/account/mfa/disable")
def mfa_disable(d:dict=Body(...),a=Depends(actor)):
    if a.get("key"):fail(403,"Session humaine nécessaire.")
    rate_limit("mfa_disable:"+str(a["id"]),6)
    pw=d.get("current_password")
    if not isinstance(pw,str) or len(pw)>256:fail(422,"Mot de passe invalide.")
    with tx(immediate=True) as conn:
        current_actor(conn,a)
        u=row(conn,"SELECT * FROM users WHERE id=? AND disabled=0",(a["id"],))
        if not u["mfa_secret"] or not check_password(pw,u["password"]):fail(403,"Vérification impossible.")
        require_mfa(conn,u,d.get("mfa_code"),403)
        mfa.clear(conn,u["id"])
        audit(conn,None,a["actor"],"mfa_disabled")
    response=JSONResponse({"ok":True})
    response.delete_cookie("outreach_session",path="/")
    return response
