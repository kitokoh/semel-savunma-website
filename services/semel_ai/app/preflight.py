"""Read-only checks. --connect performs TLS login/NOOP, never SMTP DATA or mail sending."""
import os,json,ssl,smtplib,imaplib
from urllib.parse import urlsplit
from pathlib import Path
from .core import tx,rows,mailbox,norm_email,dry_run,SCHEMA_VERSION,mailbox_conflict
from .ai import request_json
from . import mfa

def config_errors(cfg,sender):
    errors=[]
    if not isinstance(cfg,dict): return ["Configuration non structurée"]
    for key in ("email","smtp_host","smtp_user","smtp_password","imap_host","imap_user","imap_password"):
        if not isinstance(cfg.get(key),str) or not cfg[key].strip():errors.append("Champ absent : "+key)
    try:
        if norm_email(cfg.get("email",""))!=sender: errors.append("Adresse de boîte différente de l'identité de l'espace")
    except ValueError:errors.append("Adresse de boîte invalide")
    if cfg.get("smtp_security","ssl") not in ("ssl","starttls"):errors.append("SMTP doit utiliser TLS")
    for k,default in (("smtp_port",465),("imap_port",993)):
        try:
            if not 1<=int(cfg.get(k,default))<=65535:raise ValueError()
        except (ValueError,TypeError):errors.append("Port invalide : "+k)
    return errors

def probe_mail(cfg):
    ctx=ssl.create_default_context()
    mode=cfg.get("smtp_security","ssl")
    if mode=="ssl": smtp=smtplib.SMTP_SSL(cfg["smtp_host"],int(cfg.get("smtp_port",465)),context=ctx,timeout=8)
    else: smtp=smtplib.SMTP(cfg["smtp_host"],int(cfg.get("smtp_port",587)),timeout=8)
    with smtp as s:
        if mode=="starttls": s.ehlo();s.starttls(context=ctx);s.ehlo()
        s.login(cfg["smtp_user"],cfg["smtp_password"])
        if s.noop()[0]!=250:raise RuntimeError("SMTP NOOP")
    with imaplib.IMAP4_SSL(cfg["imap_host"],int(cfg.get("imap_port",993)),ssl_context=ctx,timeout=8) as i:
        i.login(cfg["imap_user"],cfg["imap_password"])
        if i.select("INBOX",readonly=True)[0]!="OK":raise RuntimeError("IMAP select")

def preflight(connect=False):
    failures=0
    def result(ok,name,note=""):
        nonlocal failures
        if not ok:failures+=1
        print(("OK" if ok else "ERREUR")+" — "+name+(" : "+note if note else ""))
    with tx() as conn:
        version=conn.execute("PRAGMA user_version").fetchone()[0]
        integrity=conn.execute("PRAGMA quick_check").fetchone()[0]
        spaces=rows(conn,"SELECT id,name,sender_email,signature FROM workspaces")
        enabled_mfa=rows(conn,"SELECT mfa_secret FROM users WHERE mfa_secret IS NOT NULL")
        legacy=conn.execute("SELECT count(*) FROM api_keys WHERE revoked=0 AND expires IS NULL").fetchone()[0]
    result(version==SCHEMA_VERSION and integrity=="ok","Base de données")
    if legacy:print(f"ATTENTION — {legacy} clé(s) API historique(s) sans expiration : prévoir rotation et révocation.")
    if enabled_mfa:
        try:
            for account in enabled_mfa:mfa.decrypt(account["mfa_secret"])
            result(True,"Clé MFA compatible avec les comptes inscrits")
        except mfa.MFAUnavailable:result(False,"Clé MFA absente ou incompatible")
    elif mfa.configured():print("INFO — MFA disponible, aucun compte inscrit.")
    else:print("INFO — MFA facultative non configurée.")
    result(os.getenv("SEND_MODE","simulate") in ("simulate","live"),"Mode d'envoi","simulation" if dry_run() else "live")
    raw_limit=os.getenv("DAILY_LIMIT","15")
    result(raw_limit.isdigit() and 1<=int(raw_limit)<=25,"Limite d'envoi")
    print("INFO — cookie sécurisé : "+("oui" if os.getenv("SECURE_COOKIE","1")=="1" else "non, test local uniquement"))
    result(bool(spaces),"Espaces","Crée un administrateur si nécessaire" if not spaces else str(len(spaces)))
    for w in spaces:
        cfg=mailbox(w["id"])
        result(bool(w["sender_email"] and w["signature"]),f"Espace {w['id']} : identité")
        if not cfg and dry_run(): print(f"INFO — Espace {w['id']} : boîte non configurée (simulation).");continue
        errors=config_errors(cfg,w["sender_email"])
        if not errors and cfg.get("live_enabled") is True and mailbox_conflict(w["id"],cfg):errors.append("Boîte IMAP ou expéditeur partagé avec un autre espace live")
        result(not errors,f"Espace {w['id']} : boîte","; ".join(errors))
        if not dry_run() and cfg.get("live_enabled") is not True:print(f"INFO — Espace {w['id']} : envois réels désactivés pour cette boîte.")
        if connect and not errors:
            try:probe_mail(cfg);result(True,f"Espace {w['id']} : SMTP / IMAP TLS, sans envoi")
            except Exception:result(False,f"Espace {w['id']} : SMTP / IMAP TLS","Connexion ou authentification impossible")
    provider=os.getenv("AI_PROVIDER","ollama")
    if provider=="ollama":
        model=os.getenv("OLLAMA_MODEL","qwen3:4b")
        url=os.getenv("OLLAMA_URL","http://127.0.0.1:11434").rstrip("/")
        if connect:
            try:
                tags=request_json(url+"/api/tags",timeout=8).get("models",[])
                result(any(x.get("name")==model or x.get("model")==model for x in tags),"Ollama : modèle disponible")
            except Exception:result(False,"Ollama","Serveur indisponible")
        else:print("INFO — Ollama configuré ; non interrogé.")
    elif provider=="compatible":
        result(all(os.getenv(k) for k in ("AI_COMPATIBLE_URL","AI_COMPATIBLE_MODEL","AI_COMPATIBLE_KEY")),"API IA externe explicite")
        print("INFO — Aucun appel IA payant exécuté.")
    else:result(False,"Fournisseur IA")
    search=os.getenv("SEARXNG_URL","")
    if search:
        if connect:
            # A benign query is sent through the configured search service, not contact data.
            try:
                request_json(search.rstrip("/")+"/search?q=searxng&format=json",timeout=15)
                result(True,"SearXNG : API JSON")
            except Exception:result(False,"SearXNG","API JSON inaccessible")
        else:print("INFO — SearXNG configuré ; non interrogé.")
    else:print("INFO — SearXNG désactivé.")
    print(f"Mesures à corriger : {failures}. Aucun message transmis.")
    return int(failures>0)
