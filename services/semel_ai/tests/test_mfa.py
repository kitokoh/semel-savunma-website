import os,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from cryptography.fernet import Fernet
from app import core,main,mfa

class MFATests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.old=core.DATABASE;core.DATABASE=Path(self.tmp.name)/"test.db"
        self.env=patch.dict(os.environ,{"MFA_KEY":Fernet.generate_key().decode(),"SEND_MODE":"simulate"});self.env.start()
        main.LOGIN_ATTEMPTS.clear();core.init_db()
        with core.tx() as c:
            self.uid=c.execute("INSERT INTO users(email,password,superadmin) VALUES(?,?,1)",("test@example.invalid",core.hash_password("test-admin-password"))).lastrowid
            self.w=c.execute("INSERT INTO workspaces(name) VALUES('Test')").lastrowid
        self.client=TestClient(main.app,base_url="https://testserver")
        self.client.__enter__()
        r=self.login();self.assertEqual(r.status_code,200,r.text);self.csrf=r.json()["csrf"]
        self.fixed=1800000000;self.step=self.fixed//30
    def tearDown(self):
        self.client.__exit__(None,None,None);self.env.stop();core.DATABASE=self.old;self.tmp.cleanup()
    def login(self,code=None,password="test-admin-password"):
        return self.client.post("/api/login",json={"email":"test@example.invalid","password":password,**({"mfa_code":code} if code else {})})
    def post(self,path,data):
        return self.client.post(path,json=data,headers={"X-CSRF-Token":self.csrf})
    def enroll(self):
        r=self.post("/api/account/mfa/setup",{"current_password":"test-admin-password"})
        self.assertEqual(r.status_code,200,r.text)
        secret=r.json()["secret"]
        with patch("app.mfa.current_step",return_value=self.step):
            r=self.post("/api/account/mfa/confirm",{"code":mfa.totp(secret,self.step)})
        self.assertEqual(r.status_code,200,r.text)
        codes=r.json()["recovery_codes"];self.assertEqual(len(codes),8)
        with core.tx() as c:
            u=c.execute("SELECT mfa_secret,mfa_pending_secret FROM users WHERE id=?",(self.uid,)).fetchone()
            self.assertNotEqual(u["mfa_secret"],secret);self.assertIsNone(u["mfa_pending_secret"])
            self.assertNotIn(codes[0],[r[0] for r in c.execute("SELECT code_hash FROM recovery_codes")])
        self.assertEqual(self.client.get("/api/me").status_code,401)
        return secret,codes
    def test_enrollment_login_replay_and_recovery(self):
        secret,codes=self.enroll()
        with patch("app.mfa.current_step",return_value=self.step):
            self.assertEqual(self.login().status_code,401)
            self.assertEqual(self.login(mfa.totp(secret,self.step)).status_code,401) # enrollment consumed it
        with patch("app.mfa.current_step",return_value=self.step+1):
            self.assertEqual(self.login(mfa.totp(secret,self.step+1)).status_code,200)
            self.assertEqual(self.login(mfa.totp(secret,self.step+1)).status_code,401)
        self.assertEqual(self.login(codes[0]).status_code,200)
        self.assertEqual(self.login(codes[0]).status_code,401)
    def test_disable_requires_password_and_unused_factor(self):
        secret,codes=self.enroll()
        r=self.login(codes[0]);self.assertEqual(r.status_code,200)
        self.csrf=r.json()["csrf"]
        self.assertEqual(self.post("/api/account/mfa/disable",{"current_password":"test-admin-password","mfa_code":codes[0]}).status_code,403)
        self.assertEqual(self.post("/api/account/mfa/disable",{"current_password":"test-admin-password","mfa_code":codes[1]}).status_code,200)
        self.assertEqual(self.client.get("/api/me").status_code,401)
        self.assertEqual(self.login().status_code,200)
    def test_password_change_requires_factor(self):
        secret,codes=self.enroll()
        r=self.login(codes[0]);self.assertEqual(r.status_code,200);self.csrf=r.json()["csrf"]
        data={"current_password":"test-admin-password","new_password":"new-secure-password"}
        self.assertEqual(self.post("/api/account/password",data).status_code,403)
        self.assertEqual(self.post("/api/account/password",{**data,"mfa_code":codes[1]}).status_code,200)
        self.assertEqual(self.login(password="new-secure-password").status_code,401)
        self.assertEqual(self.login(codes[2],password="new-secure-password").status_code,200)
    def test_standard_totp_vector(self):
        import base64
        secret=base64.b32encode(b"12345678901234567890").decode().rstrip("=")
        self.assertEqual(mfa.totp(secret,59//30),"287082")
