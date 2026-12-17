import argparse, getpass, os
from .core import init_db, tx, norm_email, hash_password, revoke_approvals, audit
from .worker import run_forever

def main():
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="cmd",required=True)
    sub.add_parser("init")
    admin=sub.add_parser("admin")
    admin.add_argument("--email",required=True)
    admin.add_argument("--workspace",default="Mon entreprise")
    reset=sub.add_parser("reset-password")
    reset.add_argument("--email",required=True)
    mfa_reset=sub.add_parser("reset-mfa")
    mfa_reset.add_argument("--email",required=True)
    redact=sub.add_parser("redact-old")
    redact.add_argument("--workspace",required=True,type=int)
    redact.add_argument("--days",required=True,type=int)
    redact.add_argument("--apply",action="store_true")
    sub.add_parser("worker")
    sub.add_parser("preflight").add_argument("--connect",action="store_true")
    args=p.parse_args()
    init_db()
    if args.cmd=="admin":
        password=getpass.getpass("Mot de passe administrateur (12 caractères minimum) : ")
        if password!=getpass.getpass("Confirmer : "): p.error("Mots de passe différents.")
        with tx(immediate=True) as conn:
            u=conn.execute("INSERT INTO users(email,password,superadmin) VALUES(?,?,1)",(norm_email(args.email),hash_password(password))).lastrowid
            w=conn.execute("INSERT INTO workspaces(name) VALUES(?)",(args.workspace,)).lastrowid
            conn.execute("INSERT INTO members VALUES(?,?,?)",(w,u,"manager"))
        print(f"Administrateur créé. Espace #{w}.")
    elif args.cmd=="reset-password":
        password=getpass.getpass("Nouveau mot de passe (12 caractères minimum) : ")
        if password!=getpass.getpass("Confirmer : "): p.error("Mots de passe différents.")
        with tx(immediate=True) as conn:
            u=conn.execute("SELECT id FROM users WHERE email=?",(norm_email(args.email),)).fetchone()
            if not u: p.error("Compte introuvable.")
            conn.execute("UPDATE users SET password=?,mfa_pending_secret=NULL,mfa_pending_expires=NULL WHERE id=?",(hash_password(password),u["id"]))
            conn.execute("DELETE FROM sessions WHERE user_id=?",(u["id"],))
            revoke_approvals(conn,u["id"])
            audit(conn,None,"cli","password_reset",u["id"])
        print("Mot de passe remplacé ; sessions et validations planifiées révoquées.")
    elif args.cmd=="reset-mfa":
        from .mfa import clear
        email=norm_email(args.email)
        if input("Retaper l’adresse du compte pour confirmer la récupération MFA : ").strip().lower()!=email:
            p.error("Confirmation incorrecte.")
        with tx(immediate=True) as conn:
            u=conn.execute("SELECT id FROM users WHERE email=?",(email,)).fetchone()
            if not u:p.error("Compte introuvable.")
            clear(conn,u["id"]);audit(conn,None,"cli","mfa_reset",u["id"])
        print("MFA réinitialisée ; sessions et validations révoquées. Réinscription nécessaire.")
    elif args.cmd=="redact-old":
        from .retention import redact_old
        result=redact_old(args.workspace,args.days,args.apply)
        print("Appliqué" if args.apply else "Aperçu, aucune modification")
        for name,count in result.items():print(f"{name}: {count}")
    elif args.cmd=="preflight":
        from .preflight import preflight
        raise SystemExit(preflight(args.connect))
    elif args.cmd=="worker": run_forever()
if __name__=="__main__": main()
