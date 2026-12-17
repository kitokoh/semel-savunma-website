"""Optional local TOTP with one-use recovery codes and encrypted seeds."""
import os,time,base64,hashlib,hmac,struct,secrets
from cryptography.fernet import Fernet, InvalidToken
from .core import *

class MFAUnavailable(Exception):pass

def cipher():
    try:return Fernet(os.environ["MFA_KEY"].encode("ascii"))
    except (KeyError,ValueError,UnicodeError):raise MFAUnavailable("MFA : clé de chiffrement absente ou invalide.")

def configured():
    try:cipher();return True
    except MFAUnavailable:return False

def encrypt(secret):
    return cipher().encrypt(secret.encode("ascii")).decode("ascii")

def decrypt(blob):
    try:return cipher().decrypt(blob.encode("ascii")).decode("ascii")
    except (InvalidToken,UnicodeError,AttributeError):raise MFAUnavailable("MFA : clé de chiffrement incompatible.")

def new_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")

def totp(secret,step):
    key=base64.b32decode(secret+"="*((8-len(secret)%8)%8))
    raw=hmac.new(key,struct.pack(">Q",step),hashlib.sha1).digest()
    offset=raw[-1]&15
    code=struct.unpack(">I",raw[offset:offset+4])[0]&0x7fffffff
    return str(code%1_000_000).zfill(6)

def current_step():return int(time.time())//30

def accepted_step(secret,code,last=-1):
    if not isinstance(code,str) or len(code)!=6 or not code.isascii() or not code.isdigit():return None
    step=current_step()
    for candidate in (step,step-1):
        if candidate>=0 and candidate>last and hmac.compare_digest(totp(secret,candidate),code):return candidate
    return None

def recovery_hash(uid,code):
    return digest(f"outreach-recovery:{uid}:{code}")

def issue_recovery(conn,uid):
    conn.execute("DELETE FROM recovery_codes WHERE user_id=?",(uid,))
    codes=[secrets.token_hex(10) for _ in range(8)]
    for code in codes:conn.execute("INSERT INTO recovery_codes VALUES(?,?,?)",(uid,recovery_hash(uid,code),stamp()))
    return codes

def consume(conn,u,code):
    """Requires an IMMEDIATE transaction. OTP consumption and session issuance are atomic."""
    if not u["mfa_secret"]:return True
    if not isinstance(code,str) or len(code)>64:return False
    code=code.strip().lower()
    if len(code)==20 and all(ch in "0123456789abcdef" for ch in code):
        return bool(conn.execute("DELETE FROM recovery_codes WHERE user_id=? AND code_hash=?",(u["id"],recovery_hash(u["id"],code))).rowcount)
    step=accepted_step(decrypt(u["mfa_secret"]),code,u["mfa_last_step"])
    if step is None:return False
    return bool(conn.execute("UPDATE users SET mfa_last_step=? WHERE id=? AND mfa_last_step<?",(step,u["id"],step)).rowcount)

def clear(conn,uid):
    conn.execute("UPDATE users SET mfa_secret=NULL,mfa_pending_secret=NULL,mfa_pending_expires=NULL,mfa_last_step=-1 WHERE id=?",(uid,))
    conn.execute("DELETE FROM recovery_codes WHERE user_id=?",(uid,))
    conn.execute("DELETE FROM sessions WHERE user_id=?",(uid,))
    revoke_approvals(conn,uid)
