#!/usr/bin/env python3
"""Recette HTTP indépendante, simulation forcée, base et ports temporaires.

Aucun accès aux boîtes, aux prospects, au VDS ou aux secrets de production.
Les protocoles IA et recherche sont simulés par un serveur HTTP en boucle locale.
"""
import argparse, json, math, os, platform, secrets, shutil, socket, sqlite3, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import Barrier
from http.server import ThreadingHTTPServer
import httpx
from cryptography.fernet import Fernet

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from app import core,mfa
from tests.test_connectors import JsonFixture,serve

class Fixture(JsonFixture):
    def do_GET(self):
        if self.path=="/api/tags": self.reply({"models":[{"name":"fixture"}]})
        else: super().do_GET()

class Result:
    def __init__(self): self.steps=[]
    def check(self,condition,name):
        if not condition: raise RuntimeError("Échec : "+name)
        self.steps.append(name)
        print("OK — "+name,flush=True)

def wait_until(check,description,timeout=30,proc=None):
    limit=time.monotonic()+timeout
    while time.monotonic()<limit:
        if proc is not None and proc.poll() is not None:raise RuntimeError("Processus arrêté : "+description)
        try:
            value=check()
            if value:return value
        except httpx.TransportError:pass
        time.sleep(.2)
    raise RuntimeError("Délai dépassé : "+description)

@contextmanager
def process(args,env):
    with tempfile.TemporaryFile() as log:
        p=subprocess.Popen([sys.executable,*args],cwd=ROOT,env=env,stdout=log,stderr=log)
        try:yield p
        finally:
            if p.poll() is None:
                p.terminate()
                try:p.wait(timeout=8)
                except subprocess.TimeoutExpired:p.kill();p.wait()

@contextmanager
def web(env):
    # Le port est réservé puis transmis à Uvicorn : pas de conflit/écrasement.
    sock=socket.socket(socket.AF_INET,socket.SOCK_STREAM)
    try:
        sock.bind(("127.0.0.1",0));sock.listen(128)
        port=sock.getsockname()[1]
        with tempfile.TemporaryFile() as log:
            p=subprocess.Popen([sys.executable,"-m","uvicorn","app.main:app","--fd",str(sock.fileno()),"--workers","1","--no-proxy-headers"],cwd=ROOT,env=env,pass_fds=(sock.fileno(),),stdout=log,stderr=log)
            try:
                sock.close()
                url=f"http://127.0.0.1:{port}"
                with httpx.Client(base_url=url,timeout=8,trust_env=False) as check:
                    wait_until(lambda: check.get("/health").status_code==200,"serveur HTTP",proc=p)
                yield url
            finally:
                if p.poll() is None:
                    p.terminate()
                    try:p.wait(timeout=8)
                    except subprocess.TimeoutExpired:p.kill();p.wait()
    finally:sock.close()

def client(stack,url):
    return stack.enter_context(httpx.Client(base_url=url,timeout=15,trust_env=False,follow_redirects=False))

def api(c,method,path,data=None,status=200,csrf=None,token=None):
    headers={}
    if csrf:headers["X-CSRF-Token"]=csrf
    if token:headers["Authorization"]="Bearer "+token
    r=c.request(method,path,json=data,headers=headers)
    if r.status_code!=status:raise RuntimeError(f"{method} {path}: attendu {status}, obtenu {r.status_code}")
    return r.json()

def login(c,email,password,code=None,status=200):
    d={"email":email,"password":password}
    if code is not None:d["mfa_code"]=code
    return api(c,"POST","/api/login",d,status=status)

def p95(values):
    return round(sorted(values)[max(0,math.ceil(.95*len(values))-1)],3)

def benchmark(sessions,w):
    barrier=Barrier(len(sessions),timeout=20)
    paths=["overview","contacts","analytics"]
    def run(c):
        barrier.wait()
        samples=[]
        for i in range(30):
            route=paths[i%3];start=time.perf_counter()
            data=api(c,"GET",f"/api/w/{w}/{route}")
            if route=="contacts" and len(data)!=500:raise RuntimeError("Population de benchmark incorrecte")
            samples.append((route,(time.perf_counter()-start)*1000))
        return samples
    with ThreadPoolExecutor(max_workers=len(sessions)) as pool:
        rows=[item for batch in pool.map(run,sessions) for item in batch]
    return {"sessions":len(sessions),"requests":len(rows),"contacts":500,"p95_ms":p95([ms for _,ms in rows]),"per_route_p95_ms":{r:p95([ms for n,ms in rows if n==r]) for r in paths}}

def run():
    result=Result()
    admin_email="qa-admin@example.invalid";viewer_email="qa-reader@example.invalid"
    password=secrets.token_urlsafe(30);viewer_password=secrets.token_urlsafe(30)
    old_db=core.DATABASE
    with tempfile.TemporaryDirectory(prefix="outreach-recette-") as folder, ExitStack() as stack:
        try:
            root=Path(folder);db_path=root/"source.db";empty=root/"mailboxes.json";empty.write_text("{}")
            fixture=ThreadingHTTPServer(("127.0.0.1",0),Fixture);fixture.requests=[]
            stack.enter_context(serve(fixture))
            service=f"http://127.0.0.1:{fixture.server_port}"
            env={k:v for k,v in os.environ.items() if k.lower() not in ("http_proxy","https_proxy","all_proxy","no_proxy") and not k.startswith("AI_COMPATIBLE_")}
            env.update(DATABASE_PATH=str(db_path),SEND_MODE="simulate",SECURE_COOKIE="0",DAILY_LIMIT="15",MAILBOX_CONFIG_FILE=str(empty),AI_PROVIDER="ollama",OLLAMA_URL=service,OLLAMA_MODEL="fixture",SEARXNG_URL=service,MFA_KEY=Fernet.generate_key().decode(),NO_PROXY="127.0.0.1,localhost",PYTHONDONTWRITEBYTECODE="1")
            core.DATABASE=db_path;core.init_db()
            with core.tx(immediate=True) as c:
                c.execute("INSERT INTO users(email,password,superadmin) VALUES(?,?,1)",(admin_email,core.hash_password(password)))
                w=c.execute("INSERT INTO workspaces(name) VALUES('CML — recette fictive')").lastrowid
            url=stack.enter_context(web(env));admin=client(stack,url)
            result.check(admin.get("/health").json()=={"status":"ok","send_mode":"simulation"},"HTTP Uvicorn, schéma valide et simulation forcée")
            page=admin.get("/")
            result.check(page.status_code==200 and "AI Outreach Engine" in page.text and admin.get("/static/app.js").status_code==200 and admin.get("/static/style.css").status_code==200 and "frame-ancestors 'none'" in page.headers.get("Content-Security-Policy",""),"Page et fichiers statiques servis ; en-têtes de protection")
            result.check(admin.get(f"/api/w/{w}/overview").status_code==401,"Lecture anonyme refusée")
            csrf=login(admin,admin_email,password)["csrf"]
            def call(method,path,data=None,status=200,**kw):return api(admin,method,path,data,status,csrf=csrf,**kw)
            def ws(method,path,data=None,status=200,**kw):return call(method,f"/api/w/{w}"+path,data,status,**kw)
            w2=call("POST","/api/workspaces",{"name":"Leopardo — recette fictive"})["id"]
            for wid,name in [(w,"CML"),(w2,"Leopardo")]:
                call("PUT",f"/api/w/{wid}/settings",{"name":name+" — recette fictive","description":"Données de démonstration","sender_name":name,"sender_email":name.lower()+"@example.invalid","signature":"Signature fictive","language":"fr","preferences":""})
            ws("POST","/members",{"email":viewer_email,"password":viewer_password,"role":"viewer"})
            readers=[client(stack,url) for _ in range(5)]
            reader_csrf=[login(c,viewer_email,viewer_password)["csrf"] for c in readers]
            result.check(readers[0].get(f"/api/w/{w2}/overview").status_code==403 and readers[0].post(f"/api/w/{w}/campaigns",json={"name":"x","objective":"x"},headers={"X-CSRF-Token":reader_csrf[0]}).status_code==403,"Séparation des espaces et lecture seule")
            key=ws("POST","/keys",{"name":"Clé QA","scope":"read","valid_days":1})
            api(admin,"GET",f"/api/w/{w}/overview",token=key["token"])
            api(admin,"POST",f"/api/w/{w}/contacts",{"email":"forbidden@example.invalid"},status=403,token=key["token"])
            api(admin,"GET",f"/api/w/{w2}/overview",status=403,token=key["token"])
            ws("POST",f"/keys/{key['id']}/revoke")
            api(admin,"GET",f"/api/w/{w}/overview",status=401,token=key["token"])
            result.check(True,"Clé lecture seule, séparation, révocation")
            for start in range(0,500,100):
                raw="email,name,organization\n"+"\n".join(f"qa-{i:03d}@example.invalid,QA {i},Organisation fictive" for i in range(start,start+100))
                result.check(ws("POST","/contacts/import",{"csv":raw})["added"]==100,f"Import CSV {start+1} à {start+100}")
            contacts=ws("GET","/contacts")
            chosen=contacts[:3]
            for c in chosen:
                ws("POST",f"/contacts/{c['id']}/verify",{"source":"Fixture locale","basis":"Recette fictive, aucun envoi","confirmed":True})
            campaign=ws("POST","/campaigns",{"name":"Recette","objective":"Validation technique fictive"})["id"]
            mid=ws("POST","/messages",{"campaign_id":campaign,"contact_id":chosen[0]["id"],"generate":True})["id"]
            result.check(len(fixture.requests)==1,"Génération synchrone par API IA fictive")
            def approval(mid):
                x=ws("GET",f"/messages/{mid}/preview")
                return {"scheduled":core.stamp(),"confirmed":True,"reviewed_body":x["body"],"reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"],"reviewed_mode":"simulation"}
            ws("POST",f"/messages/{mid}/approve",{**approval(mid),"reviewed_recipient":"wrong@example.invalid"},409)
            ws("POST",f"/messages/{mid}/approve",approval(mid))
            result.check(ws("PUT","/dispatch",{"paused":True,"confirmed":True})["revoked_approvals"]==1,"Pause retire la validation")
            ws("POST",f"/messages/{mid}/approve",approval(mid),409)
            ws("PUT","/dispatch",{"paused":False,"confirmed":True})
            result.check(ws("GET","/messages")[0]["status"]=="draft","Reprise sans envoi spontané")
            ws("POST",f"/messages/{mid}/approve",approval(mid))
            ws("POST","/draft-jobs",{"campaign_id":campaign,"contact_ids":[chosen[1]["id"]]})
            ws("POST","/research",{"query":"Organisation fictive en recette"})
            ws("POST","/research-plans",{"name":"Recherche QA","query":"Organisation fictive","interval_hours":24})
            ws("POST","/suppress",{"email":chosen[2]["email"],"reason":"Test exclusion"})
            ws("POST","/messages",{"campaign_id":campaign,"contact_id":chosen[2]["id"],"subject":"Test","body":"Test"},409)
            result.check(True,"Validation exacte ; exclusion empêche la préparation ; recherche fictive")
            worker=stack.enter_context(process(["-m","app","worker"],env))
            def processed():
                msgs=ws("GET","/messages")
                jobs=ws("GET","/draft-jobs")
                return any(m["id"]==mid and m["status"]=="simulated" for m in msgs) and jobs and jobs[0]["status"]=="done" and bool(ws("GET","/research-plans")[0]["last_run"])
            wait_until(processed,"simulation, génération asynchrone et recherche",proc=worker)
            result.check(ws("GET","/worker-status")["imap_status"]=="simulation" and len(fixture.requests)==2,"Worker indépendant : simulation, tâche IA et recherche récurrente")
            with core.tx() as conn:
                records=core.rows(conn,"SELECT attempted_at,sent_at FROM messages")
                result.check(all(m["attempted_at"] is None and m["sent_at"] is None for m in records),"Aucune tentative d'envoi de messagerie")
            second=subprocess.run([sys.executable,"-m","app","worker"],cwd=ROOT,env=env,capture_output=True,timeout=8)
            result.check(second.returncode!=0 and b"worker" in second.stderr.lower(),"Verrou exclusif du worker")
            perf=benchmark(readers,w)
            result.check(perf["p95_ms"]<=1000,"Objectif local de latence : 5 sessions, 150 lectures, 500 contacts")
            secret=call("POST","/api/account/mfa/setup",{"current_password":password})["secret"]
            code=mfa.totp(secret,mfa.current_step())
            recovery=call("POST","/api/account/mfa/confirm",{"code":code})["recovery_codes"]
            result.check(len(recovery)==8 and admin.get("/api/me").status_code==401,"MFA inscrite et session antérieure révoquée")
            login(admin,admin_email,password,status=401)
            csrf=login(admin,admin_email,password,recovery[0])["csrf"]
            other=client(stack,url);login(other,admin_email,password,recovery[0],status=401)
            result.check(admin.get("/api/me").json()["mfa_enabled"],"Connexion avec récupération et rejet du rejeu")
            pf=subprocess.run([sys.executable,"-m","app","preflight","--connect"],cwd=ROOT,env=env,capture_output=True,timeout=30)
            result.check(pf.returncode==0,"Préflight avec services IA/recherche fictifs, sans accès mail")
            backup=root/"backup.db"
            subprocess.run([sys.executable,"scripts/backup.py",str(backup)],cwd=ROOT,env=env,check=True,capture_output=True,timeout=15)
            result.check(backup.stat().st_mode & 0o777==0o600,"Sauvegarde en ligne, privée")
            start=time.perf_counter()
            restored=root/"restore.db";shutil.copy2(backup,restored)
            restore_env={**env,"DATABASE_PATH":str(restored)}
            restore_url=stack.enter_context(web(restore_env));restored_client=client(stack,restore_url)
            login(restored_client,admin_email,password,recovery[1])
            restored_msgs=api(restored_client,"GET",f"/api/w/{w}/messages")
            restored_contacts=api(restored_client,"GET",f"/api/w/{w}/contacts")
            with sqlite3.connect(restored) as conn:integrity=conn.execute("PRAGMA integrity_check").fetchone()[0]
            result.check(integrity=="ok" and any(m["id"]==mid and m["status"]=="simulated" for m in restored_msgs) and len(restored_contacts)==500 and any(c["email"]==chosen[2]["email"] and c["suppressed"] for c in restored_contacts),"Restauration isolée : connexion MFA, messages, contacts, exclusions et intégrité")
            restore_s=round(time.perf_counter()-start,3)
            return {"version":"0.4.0","date_utc":datetime.now(timezone.utc).isoformat(),"scope":"simulation HTTP locale; données fictives; pas Verinox","environment":{"python":platform.python_version(),"sqlite":sqlite3.sqlite_version,"cpu_affinity_count":len(os.sched_getaffinity(0)) if hasattr(os,"sched_getaffinity") else None},"passed":len(result.steps),"checks":result.steps,"benchmark":perf,"restore_local_seconds":restore_s,"network":"loopback uniquement, Ollama/SearXNG fictifs, aucune boîte de messagerie","not_validated":["Verinox/Docker","vrai modèle et moteur","vraie messagerie","rendu navigateur","TLS du proxy et charge réelle","RPO/RTO de production"]}
        finally:core.DATABASE=old_db

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,help="Nouveau rapport JSON (refus d'écrasement)")
    args=parser.parse_args()
    if args.output and (args.output.exists() or args.output.is_symlink()):parser.error("Rapport déjà existant.")
    report=run()
    print(json.dumps(report,indent=2,ensure_ascii=False))
    if args.output:
        with args.output.open("x",encoding="utf-8") as handle:json.dump(report,handle,ensure_ascii=False,indent=2);handle.write("\n")
if __name__=="__main__":main()
