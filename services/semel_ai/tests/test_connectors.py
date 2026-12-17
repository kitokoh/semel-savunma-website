"""Protocol checks against loopback-only fake services, never real providers or recipients."""
import os, json, ssl, tempfile, threading, subprocess, shutil, socketserver, unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from app import ai, core, worker

class JsonFixture(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        self.server.requests.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self.reply({"message":{"content":json.dumps({"subject":"Test local","body":"Brouillon de test"})}})
    def do_GET(self):
        self.reply({"results":[{"title":"Fiction","url":"https://example.invalid/","content":"Source fictive"},{"title":"Ignore","url":"javascript:alert(1)"}]})
    def reply(self,obj):
        data=json.dumps(obj).encode()
        self.send_response(200);self.send_header("Content-Type","application/json");self.send_header("Content-Length",str(len(data)));self.end_headers()
        self.wfile.write(data)
@contextmanager
def serve(server):
    thread=threading.Thread(target=server.serve_forever,kwargs={"poll_interval":0.02},daemon=True);thread.start()
    try:yield server
    finally:server.shutdown();server.server_close();thread.join(timeout=2)

class TLSFixture(socketserver.ThreadingTCPServer):
    daemon_threads=True
    def __init__(self,handler,ctx):
        self.ctx=ctx
        self.messages=[]
        self.inbox=[]
        super().__init__(("127.0.0.1",0),handler)
    def get_request(self):
        sock,addr=super().get_request()
        sock.settimeout(8)
        return self.ctx.wrap_socket(sock,server_side=True),addr

class SMTPFixture(socketserver.StreamRequestHandler):
    def send(self,raw):self.wfile.write(raw+b"\r\n");self.wfile.flush()
    def handle(self):
        self.send(b"220 localhost test SMTP")
        while True:
            raw=self.rfile.readline(65536)
            if not raw:return
            command=raw.strip().upper()
            if command.startswith(b"EHLO"):
                self.wfile.write(b"250-localhost\r\n250 AUTH PLAIN LOGIN\r\n")
            elif command.startswith(b"AUTH"):self.send(b"235 Authenticated (fixture)")
            elif command.startswith((b"MAIL FROM:",b"RCPT TO:")):self.send(b"250 OK")
            elif command==b"DATA":
                self.send(b"354 End with dot")
                message=[]
                while True:
                    line=self.rfile.readline(65536)
                    if not line:return
                    if line==b".\r\n":break
                    message.append(line)
                self.server.messages.append(b"".join(message))
                self.send(b"250 Captured locally")
            elif command==b"NOOP":self.send(b"250 OK")
            elif command==b"QUIT":self.send(b"221 Goodbye");return
            else:self.send(b"250 OK")

class IMAPFixture(socketserver.StreamRequestHandler):
    def send(self,raw):self.wfile.write(raw+b"\r\n");self.wfile.flush()
    def handle(self):
        self.send(b"* OK localhost test IMAP")
        while True:
            data=self.rfile.readline(65536)
            if not data:return
            tag,_,command=data.strip().partition(b" ")
            command=command.upper()
            if command==b"CAPABILITY":
                self.send(b"* CAPABILITY IMAP4rev1")
            elif command.startswith(b"LOGIN"):pass
            elif command.startswith((b"EXAMINE",b"SELECT")):
                self.send(b"* "+str(len(self.server.inbox)).encode()+b" EXISTS")
                self.send(b"* OK [UIDVALIDITY 7] valid")
            elif command.startswith(b"UID SEARCH"):
                low=int(command.split()[-1].split(b":")[0])
                uids=b" ".join(str(i).encode() for i in range(low,len(self.server.inbox)+1))
                self.send(b"* SEARCH "+uids)
            elif command.startswith(b"UID FETCH"):
                uid=int(command.split()[2]);raw=self.server.inbox[uid-1]
                self.wfile.write(b"* "+str(uid).encode()+b" FETCH (UID "+str(uid).encode()+b" BODY[]<0> {"+str(len(raw)).encode()+b"}\r\n"+raw+b")\r\n")
                self.wfile.flush()
            elif command==b"LOGOUT":
                self.send(b"* BYE test logout");self.send(tag+b" OK LOGOUT");return
            self.send(tag+b" OK completed")

class ConnectorTests(unittest.TestCase):
    def test_http_ollama_and_searxng_protocol(self):
        server=ThreadingHTTPServer(("127.0.0.1",0),JsonFixture);server.requests=[]
        with serve(server):
            url=f"http://127.0.0.1:{server.server_port}"
            with patch.dict(os.environ,{"AI_PROVIDER":"ollama","OLLAMA_URL":url,"OLLAMA_MODEL":"fixture","SEARXNG_URL":url}):
                subject,body=ai.generate({"name":"CML","description":"Service","language":"fr","preferences":""},{"name":"Contact","organization":"Fiction","notes":"Contexte","email":"private@example.invalid"},{"objective":"Présentation"},[])
                self.assertEqual(subject,"Test local")
                self.assertEqual(body,"Brouillon de test")
                request=server.requests[0]
                self.assertEqual(request["model"],"fixture")
                self.assertFalse(request["stream"])
                self.assertNotIn("private@example.invalid",json.dumps(request))
                results=ai.search_organizations("Entreprise fictive")
                self.assertEqual(len(results),1)
                self.assertEqual(results[0]["url"],"https://example.invalid/")
    @unittest.skipUnless(shutil.which("openssl"),"OpenSSL nécessaire au certificat de test")
    def test_smtp_and_imap_tls_loopback(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d);cert=path/"cert.pem";key=path/"key.pem"
            subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key)
            smtp=TLSFixture(SMTPFixture,ctx);imap=TLSFixture(IMAPFixture,ctx)
            saved=core.DATABASE;core.DATABASE=path/"test.db"
            try:
                core.init_db()
                with core.tx() as db:
                    u=db.execute("INSERT INTO users(email,password,superadmin) VALUES('admin@example.invalid','test',1)").lastrowid
                    w=db.execute("INSERT INTO workspaces(name,sender_name,sender_email,signature) VALUES('CML','Test','sender@example.invalid','Signature')").lastrowid
                    c=db.execute("INSERT INTO contacts(workspace_id,email,verified,created) VALUES(?, 'recipient@example.invalid', 1,?)",(w,core.stamp())).lastrowid
                    p=db.execute("INSERT INTO campaigns(workspace_id,name,objective,created) VALUES(?,'Test','Objet',?)",(w,core.stamp())).lastrowid
                    m=db.execute("INSERT INTO messages(workspace_id,campaign_id,contact_id,subject,body,status,scheduled,approval_mode,final_body,from_email,from_name,approved_by,created) VALUES(?,?,?,'Local','Corps','queued',?,'live',?,'sender@example.invalid','Test',?,?)",(w,p,c,core.stamp(),core.final_copy("Corps",{"signature":"Signature","language":"fr"}),u,core.stamp())).lastrowid
                cfg={"email":"sender@example.invalid","smtp_host":"localhost","smtp_port":smtp.server_address[1],"smtp_security":"ssl","smtp_user":"test","smtp_password":"fixture","imap_host":"localhost","imap_port":imap.server_address[1],"imap_user":"test","imap_password":"fixture","live_enabled":True}
                with serve(smtp),serve(imap),patch.dict(os.environ,{"SSL_CERT_FILE":str(cert),"SEND_MODE":"live"}),patch("app.worker.mailbox",return_value=cfg):
                    worker.process_workspace(w)
                    self.assertEqual(len(smtp.messages),1)
                    with core.tx() as db:msg=dict(db.execute("SELECT * FROM messages WHERE id=?",(m,)).fetchone())
                    self.assertEqual(msg["status"],"sent")
                    self.assertIn(b"recipient@example.invalid",smtp.messages[0])
                    imap.inbox.append(("From: recipient@example.invalid\r\nSubject: STOP\r\nMessage-ID: <reply@example.invalid>\r\nIn-Reply-To: "+msg["message_id"]+"\r\n\r\nSTOP\r\n").encode())
                    worker.process_workspace(w)
                    with core.tx() as db:
                        self.assertTrue(core.is_suppressed(db,w,"recipient@example.invalid"))
                        self.assertEqual(db.execute("SELECT count(*) FROM replies").fetchone()[0],1)
                    self.assertEqual(len(smtp.messages),1)
            finally:core.DATABASE=saved
