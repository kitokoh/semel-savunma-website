import os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from datetime import timedelta
from fastapi.testclient import TestClient
from app import core, main, worker

class OutreachTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.old_db=core.DATABASE
        core.DATABASE=Path(self.tmp.name)/"test.db"
        self.old_mode=os.environ.get("SEND_MODE")
        os.environ["SEND_MODE"]="simulate"
        main.LOGIN_ATTEMPTS.clear()
        core.init_db()
        with core.tx() as c:
            self.user=c.execute("INSERT INTO users(email,password,superadmin) VALUES(?,?,1)",("admin@example.org",core.hash_password("admin-test-pass"))).lastrowid
            self.w=c.execute("INSERT INTO workspaces(name,description,sender_name,sender_email,signature) VALUES(?,?,?,?,?)",("CML","Logiciel B2B","CML","company@example.org","Équipe CML")).lastrowid
            self.w2=c.execute("INSERT INTO workspaces(name) VALUES(?)",("Leopardo",)).lastrowid
            self.editor=c.execute("INSERT INTO users(email,password) VALUES(?,?)",("editor@example.org",core.hash_password("editor-test-pass"))).lastrowid
            c.execute("INSERT INTO members VALUES(?,?,?)",(self.w,self.editor,"editor"))
        self.client=TestClient(main.app,base_url="https://testserver")
        self.client.__enter__()
        r=self.client.post("/api/login",json={"email":"admin@example.org","password":"admin-test-pass"})
        self.assertEqual(r.status_code,200,r.text)
        self.csrf=r.json()["csrf"]
    def tearDown(self):
        self.client.__exit__(None,None,None)
        core.DATABASE=self.old_db
        if self.old_mode is None: os.environ.pop("SEND_MODE",None)
        else: os.environ["SEND_MODE"]=self.old_mode
        self.tmp.cleanup()
    def call(self,method,path,data=None,expected=200):
        r=self.client.request(method,f"/api/w/{self.w}"+path,json=data,headers={"X-CSRF-Token":self.csrf})
        self.assertEqual(r.status_code,expected,r.text)
        return r.json()
    def setup_draft(self,generate=False):
        c=self.call("POST","/contacts",{"email":"contact@example.net","organization":"Prospect"} )["id"]
        p=self.call("POST","/campaigns",{"name":"Test","objective":"Présenter le service"})["id"]
        self.call("POST","/messages",{"campaign_id":p,"contact_id":c,"subject":"Bonjour","body":"Un message"},409)
        self.call("POST",f"/contacts/{c}/verify",{"source":"Contact communiqué directement","basis":"Demande documentée","confirmed":True})
        data={"campaign_id":p,"contact_id":c,"subject":"Bonjour","body":"Un message","generate":generate}
        if generate:
            with patch("app.ai.generate",return_value=("Bonjour IA","Brouillon IA")): m=self.call("POST","/messages",data)["id"]
        else: m=self.call("POST","/messages",data)["id"]
        return c,p,m
    def approve(self,m):
        x=self.call("GET",f"/messages/{m}/preview")
        data={"scheduled":core.stamp(),"confirmed":True,"reviewed_body":x["body"],"reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"],"reviewed_mode":"simulation" if core.dry_run() else "live"}
        self.call("POST",f"/messages/{m}/approve",data)
    def test_end_to_end_simulation(self):
        c,p,m=self.setup_draft(generate=True)
        self.approve(m)
        with patch("app.worker.send_smtp") as smtp:
            worker.run_once()
            smtp.assert_not_called()
        message=self.call("GET","/messages")[0]
        self.assertEqual(message["status"],"simulated")
        self.assertIn("Équipe CML",message["final_body"])
        self.assertIn("STOP",message["final_body"])
        self.call("POST",f"/messages/{m}/reset")
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
    def test_approval_exact_copy_and_csrf(self):
        _,_,m=self.setup_draft()
        x=self.call("GET",f"/messages/{m}/preview")
        self.call("POST",f"/messages/{m}/approve",{"scheduled":core.stamp(),"confirmed":True,"reviewed_body":"different","reviewed_mode":"simulation","reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"]},409)
        self.call("POST",f"/messages/{m}/approve",{"scheduled":core.stamp(),"confirmed":True,"reviewed_body":x["body"],"reviewed_mode":"live","reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"]},409)
        r=self.client.post(f"/api/w/{self.w}/campaigns",json={"name":"a","objective":"b"})
        self.assertEqual(r.status_code,403)
    def test_suppression_cancels_queue(self):
        _,_,m=self.setup_draft()
        self.approve(m)
        self.call("POST","/suppress",{"email":"contact@example.net","reason":"STOP"})
        worker.run_once()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"cancelled")
    def test_isolation_and_key(self):
        key=self.call("POST","/keys",{"name":"CML"})["token"]
        headers={"Authorization":"Bearer "+key}
        self.assertEqual(self.client.get(f"/api/w/{self.w}/overview",headers=headers).status_code,200)
        self.assertEqual(self.client.get(f"/api/w/{self.w2}/overview",headers=headers).status_code,403)
        self.assertEqual(self.client.post(f"/api/w/{self.w}/suppress",headers=headers,json={"email":"x@x.org","reason":"x"}).status_code,403)
        self.call("POST","/keys/1/revoke")
        self.assertEqual(self.client.get(f"/api/w/{self.w}/overview",headers=headers).status_code,401)
        r=self.client.post("/api/login",json={"email":"editor@example.org","password":"editor-test-pass"})
        self.assertEqual(r.status_code,200)
        self.assertEqual(self.client.get(f"/api/w/{self.w2}/contacts").status_code,403)
        self.assertEqual(self.client.get(f"/api/w/{self.w}/contacts").status_code,200)
    def test_pause(self):
        _,p,m=self.setup_draft()
        self.approve(m)
        self.call("POST",f"/campaigns/{p}/status",{"status":"paused"})
        worker.run_once()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"queued")
    def test_import_dedup(self):
        data={"csv":"email,name,organization\nhello@example.org,Jean,Org\nhello@example.org,Jean,Org\n"}
        self.assertEqual(self.call("POST","/contacts/import",data),{"added":1,"duplicates":1})
        self.assertFalse(self.call("GET","/contacts")[0]["verified"])
    def test_pilot_csv_enters_review_without_verification(self):
        from contacts import to_outreach_csv
        data={"csv":to_outreach_csv([{"email":"pilot@example.org","company":"Example","language":"uk","source":"form","status":"review"}])}
        self.assertEqual(self.call("POST","/contacts/import",data),{"added":1,"duplicates":0})
        item=self.call("GET","/contacts")[0]
        self.assertEqual(item["email"],"pilot@example.org")
        self.assertEqual(item["source"],"form")
        self.assertIn("uk",item["notes"])
        self.assertFalse(item["verified"])
        self.assertFalse(item["basis"])
        campaign=self.call("POST","/campaigns",{"name":"Pilot","objective":"Présenter le service"})["id"]
        self.call("POST","/messages",{"campaign_id":campaign,"contact_id":item["id"],"subject":"Bonjour","body":"Test"},409)
    def test_reply_stop(self):
        c,p,m=self.setup_draft()
        self.approve(m)
        with core.tx() as conn:
            conn.execute("UPDATE messages SET status='sent',sent_at=?,message_id=? WHERE id=?",(core.stamp(core.now()-timedelta(days=8)),"<original@example.org>",m))
        follow=self.call("POST","/messages",{"campaign_id":p,"contact_id":c,"parent_id":m,"subject":"Relance","body":"Bonjour"})["id"]
        self.approve(follow)
        reply=worker.parse_reply(b"From: contact@example.net\r\nSubject: STOP\r\nMessage-ID: <reply@example.net>\r\nIn-Reply-To: <original@example.org>\r\n\r\nSTOP")
        self.assertTrue(worker.record_reply(self.w,reply))
        self.assertFalse(worker.record_reply(self.w,reply))
        self.assertTrue(self.call("GET","/contacts")[0]["suppressed"])
        self.assertEqual(self.call("GET","/messages")[0]["status"],"cancelled")
    def test_live_mock_uncertainty(self):
        _,_,m=self.setup_draft()
        os.environ["SEND_MODE"]="live"
        self.approve(m)
        with patch("app.worker.mailbox",return_value={"live_enabled":True,"email":"company@example.org","imap_host":"localhost","imap_user":"test"}),patch("app.worker.sync_inbox",return_value=True),patch("app.worker.send_smtp",side_effect=TimeoutError) as smtp:
            worker.run_once(); worker.run_once()
            self.assertEqual(smtp.call_count,1)
        self.assertEqual(self.call("GET","/messages")[0]["status"],"uncertain")
    def test_simulation_approval_never_turns_live(self):
        _,_,m=self.setup_draft()
        self.approve(m)
        os.environ["SEND_MODE"]="live"
        with patch("app.worker.mailbox",return_value={"live_enabled":True,"email":"company@example.org","imap_host":"localhost","imap_user":"test"}),patch("app.worker.sync_inbox",return_value=True),patch("app.worker.send_smtp") as smtp:
            worker.run_once()
            smtp.assert_not_called()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"simulated")
    def test_batch_generation(self):
        c=self.call("POST","/contacts",{"email":"first@example.net"})["id"]
        self.call("POST",f"/contacts/{c}/verify",{"source":"Source","basis":"Justification","confirmed":True})
        p=self.call("POST","/campaigns",{"name":"Batch","objective":"Objectif"})["id"]
        self.assertEqual(self.call("POST","/draft-jobs",{"campaign_id":p,"contact_ids":[c]}),{"created":1,"skipped":0})
        with patch("app.ai.generate",return_value=("Bonjour","Corps")):
            worker.run_once()
        self.assertEqual(self.call("GET","/draft-jobs")[0]["status"],"done")
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
        self.assertEqual(self.call("POST","/draft-jobs",{"campaign_id":p,"contact_ids":[c]}),{"created":0,"skipped":1})
    def test_research_mock(self):
        with patch("app.ai.search_organizations",return_value=[{"title":"Organisation","url":"https://example.org","excerpt":"Source"}]):
            self.assertEqual(len(self.call("POST","/research",{"query":"Entreprises de logiciels en France"})),1)
        self.assertEqual(len(self.call("GET","/contacts")),0)


    def test_request_body_limit(self):
        path=f"/api/w/{self.w}/contacts/import"
        response=self.client.post(path,content=b"x"*1_000_001,headers={"Content-Type":"application/json","X-CSRF-Token":self.csrf})
        self.assertEqual(response.status_code,413)
        response=self.client.post(path,content=iter([b"x"*600_000,b"x"*600_000]),headers={"Content-Type":"application/json","X-CSRF-Token":self.csrf})
        self.assertEqual(response.status_code,413)
    def test_preflight_without_connections(self):
        from app.preflight import preflight
        import contextlib,io
        with patch("app.preflight.probe_mail") as probe,patch("app.preflight.request_json") as http,contextlib.redirect_stdout(io.StringIO()) as output:
            result=preflight(False)
            probe.assert_not_called();http.assert_not_called()
        self.assertIn("Aucun message transmis.",output.getvalue())
        self.assertEqual(result,1) # Second workspace has no sender identity.
    def test_research_plan_durable_and_isolated(self):
        from app import research
        plan=self.call("POST","/research-plans",{"name":"B2B","query":"Entreprises de démonstration","interval_hours":24})["id"]
        result=[{"title":"Organisation fictive","url":"https://example.org/office?utm_source=a#test","excerpt":"Page organisationnelle"}]
        with patch("app.ai.search_organizations",return_value=result) as search:
            worker.run_once();worker.run_once()
            self.assertEqual(search.call_count,1)
        prospects=self.call("GET","/prospects")
        self.assertEqual(len(prospects),1)
        self.assertEqual(prospects[0]["url"],"https://example.org/office")
        self.assertEqual(prospects[0]["plan_id"],plan)
        self.assertEqual(self.client.get(f"/api/w/{self.w2}/prospects").json(),[])
        self.assertEqual(self.call("GET","/contacts"),[])
        self.call("POST",f"/prospects/{prospects[0]['id']}/contact",{"email":"org@example.org","organization":"Organisation fictive","source":"https://example.org/office","confirmed_source":True})
        self.assertFalse(self.call("GET","/contacts")[0]["verified"])
        self.assertEqual(self.call("GET","/prospects")[0]["status"],"converted")
    def test_research_plan_permissions(self):
        key=self.call("POST","/keys",{"name":"Site"})["token"]
        r=self.client.post(f"/api/w/{self.w}/research-plans",json={"name":"Test","query":"Test","interval_hours":24},headers={"Authorization":"Bearer "+key})
        self.assertEqual(r.status_code,403)
        self.call("POST","/research-plans",{"name":"Test","query":"Test","interval_hours":1},422)
    def test_followup_proposal_only(self):
        c,p,m=self.setup_draft()
        with core.tx() as conn:
            conn.execute("UPDATE messages SET status='sent',sent_at=?,message_id=? WHERE id=?",(core.stamp(core.now()-timedelta(days=8)),"<original@example.org>",m))
        self.call("PUT",f"/campaigns/{p}/automation",{"auto_followup":True})
        os.environ["SEND_MODE"]="live"
        with patch("app.worker.mailbox",return_value={"live_enabled":True,"email":"company@example.org","imap_host":"localhost","imap_user":"test"}),patch("app.worker.sync_inbox",return_value=True),patch("app.ai.generate",return_value=("Relance","Texte")) as generate,patch("app.worker.send_smtp") as smtp:
            worker.run_once();worker.run_once()
            self.assertEqual(generate.call_count,1)
            smtp.assert_not_called()
        messages=self.call("GET","/messages")
        self.assertEqual(messages[0]["status"],"draft")
        self.assertEqual(messages[0]["parent_id"],m)
    def test_reply_without_reference_and_cancel_generation(self):
        c,p,m=self.setup_draft()
        row=worker.parse_reply(b"From: contact@example.net\r\nSubject: STOP\r\nMessage-ID: <unsub@example.net>\r\n\r\nSTOP")
        self.assertFalse(worker.record_reply(self.w,row))
        self.assertTrue(self.call("GET","/contacts")[0]["suppressed"])
        self.assertEqual(self.call("GET","/messages")[0]["status"],"cancelled")
    def test_recovery(self):
        _,p,m=self.setup_draft()
        with core.tx() as conn:
            conn.execute("UPDATE messages SET status='sending' WHERE id=?",(m,))
            contact=conn.execute("SELECT contact_id FROM messages WHERE id=?",(m,)).fetchone()[0]
            conn.execute("INSERT INTO draft_jobs(workspace_id,campaign_id,contact_id,status,created,attempts) VALUES(?,?,?,'generating',?,1)",(self.w,p,contact,core.stamp()))
        worker.recover_interrupted()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"uncertain")
        self.assertEqual(self.call("GET","/draft-jobs")[0]["status"],"pending")
    def test_disabled_account_revokes_sessions_and_approvals(self):
        _,_,m=self.setup_draft()
        self.call("POST","/members",{"email":"editor@example.org","role":"manager"})
        other=TestClient(main.app,base_url="https://testserver")
        login=other.post("/api/login",json={"email":"editor@example.org","password":"editor-test-pass"})
        self.assertEqual(login.status_code,200)
        x=self.call("GET",f"/messages/{m}/preview")
        r=other.post(f"/api/w/{self.w}/messages/{m}/approve",headers={"X-CSRF-Token":login.json()["csrf"]},json={"scheduled":core.stamp(),"confirmed":True,"reviewed_mode":"simulation","reviewed_body":x["body"],"reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"]})
        self.assertEqual(r.status_code,200,r.text)
        r=self.client.post(f"/api/users/{self.editor}/disable",headers={"X-CSRF-Token":self.csrf},json={"disabled":True})
        self.assertEqual(r.status_code,200)
        self.assertEqual(other.get("/api/me").status_code,401)
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
        self.assertEqual(other.post("/api/login",json={"email":"editor@example.org","password":"editor-test-pass"}).status_code,401)
    def test_password_change_revokes_sessions(self):
        _,_,m=self.setup_draft()
        self.approve(m)
        r=self.client.post("/api/account/password",headers={"X-CSRF-Token":self.csrf},json={"current_password":"admin-test-pass","new_password":"new-long-password"})
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(self.client.get("/api/me").status_code,401)
        self.assertEqual(self.client.post("/api/login",json={"email":"admin@example.org","password":"admin-test-pass"}).status_code,401)
        r=self.client.post("/api/login",json={"email":"admin@example.org","password":"new-long-password"})
        self.assertEqual(r.status_code,200)
        self.csrf=r.json()["csrf"]
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
    def test_paused_campaign_does_not_block_other_draft_jobs(self):
        c=self.call("POST","/contacts",{"email":"first@example.net"})["id"]
        self.call("POST",f"/contacts/{c}/verify",{"source":"Source","basis":"Justification","confirmed":True})
        p=self.call("POST","/campaigns",{"name":"Suspendue","objective":"Objectif"})["id"]
        p2=self.call("POST","/campaigns",{"name":"Active","objective":"Objectif"})["id"]
        for cid in (p,p2):self.call("POST","/draft-jobs",{"campaign_id":cid,"contact_ids":[c]})
        self.call("POST",f"/campaigns/{p}/status",{"status":"paused"})
        with patch("app.ai.generate",return_value=("Objet","Texte")):worker.run_once()
        self.assertEqual(self.call("GET","/draft-jobs")[0]["status"],"done")
        self.assertEqual(self.call("GET","/draft-jobs")[1]["status"],"pending")

    def review_payload(self,mid):
        x=self.call("GET",f"/messages/{mid}/preview")
        return {"message_id":mid,"scheduled":core.stamp(),"confirmed":True,"reviewed_body":x["body"],"reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"]}
    def test_batch_approval_atomic_exact_recipient(self):
        c,p,m=self.setup_draft()
        c2=self.call("POST","/contacts",{"email":"another@example.invalid"})["id"]
        self.call("POST",f"/contacts/{c2}/verify",{"source":"Fictitious","basis":"Test","confirmed":True})
        m2=self.call("POST","/messages",{"campaign_id":p,"contact_id":c2,"subject":"Hello","body":"Test"})["id"]
        items=[self.review_payload(m),self.review_payload(m2)]
        broken=[items[0],{**items[1],"reviewed_recipient":"different@example.invalid"}]
        self.call("POST","/approvals/batch",{"confirmed":True,"reviewed_mode":"simulation","items":broken},409)
        self.assertTrue(all(x["status"]=="draft" for x in self.call("GET","/messages")))
        key=self.call("POST","/keys",{"name":"Example"})["token"]
        self.assertEqual(self.client.post(f"/api/w/{self.w}/approvals/batch",headers={"Authorization":"Bearer "+key},json={"confirmed":True,"reviewed_mode":"simulation","items":items}).status_code,403)
        self.assertEqual(self.call("POST","/approvals/batch",{"confirmed":True,"reviewed_mode":"simulation","items":items})["approved"],2)
        with patch("app.worker.send_smtp") as smtp:
            worker.run_once();worker.run_once();smtp.assert_not_called()
        metric=self.call("GET","/analytics")[0]
        self.assertEqual(metric["simulations"],2);self.assertEqual(metric["smtp_accepted"],0)
    def test_reply_qualification_and_metrics(self):
        c,p,m=self.setup_draft()
        with core.tx() as conn:
            conn.execute("UPDATE messages SET status='sent',sent_at=?,message_id=? WHERE id=?",(core.stamp(),"<original@example.invalid>",m))
        for i in (1,2):
            self.assertTrue(worker.record_reply(self.w,{"external_id":f"<r{i}@example.invalid>","references":["<original@example.invalid>"],"sender":"contact@example.net","subject":"Reply","excerpt":"Thanks"}))
        replies=self.call("GET","/replies")
        self.call("PUT",f"/replies/{replies[0]['id']}/review",{"category":"interested","note":"Test"})
        metric=self.call("GET","/analytics")[0]
        self.assertEqual(metric["replies"],2);self.assertEqual(metric["replied_accepted_contacts"],1);self.assertEqual(metric["accepted_contacts"],1);self.assertEqual(metric["interested"],1)
        self.call("PUT",f"/replies/{replies[1]['id']}/review",{"category":"optout","note":"Test"})
        self.assertTrue(self.call("GET","/contacts")[0]["suppressed"])
        self.call("PUT",f"/replies/{replies[1]['id']}/review",{"category":"neutral"},409)
        self.assertEqual(self.client.get(f"/api/w/{self.w2}/analytics").json(),[])
    def test_feedback_prioritizes_same_campaign_and_retention(self):
        c,p,m=self.setup_draft()
        self.call("POST","/feedback",{"message_id":m,"rating":1,"note":"Relevant style"})
        p2=self.call("POST","/campaigns",{"name":"Other","objective":"Other"})["id"]
        m2=self.call("POST","/messages",{"campaign_id":p2,"contact_id":c,"subject":"Other","body":"Example"})["id"]
        self.call("POST","/feedback",{"message_id":m2,"rating":-1,"note":"Other campaign"})
        self.assertEqual(len(self.call("GET","/feedback")),2)
        from app.retention import redact_old
        with core.tx() as conn:
            notes=core.feedback_context(conn,self.w,p)
            self.assertEqual(notes[0]["note"],"Relevant style")
            conn.execute("UPDATE feedback SET created=? WHERE message_id=?",(core.stamp(core.now()-core.timedelta(days=100)),m))
        self.assertEqual(redact_old(self.w,90)["feedback_notes"],1)
        with core.tx() as conn:self.assertEqual(len(core.feedback_context(conn,self.w,p)),2)
        redact_old(self.w,90,apply=True)
        with core.tx() as conn:
            self.assertEqual(len(core.feedback_context(conn,self.w,p)),1)
            self.assertEqual(conn.execute("SELECT count(*) FROM feedback WHERE workspace_id=?",(self.w,)).fetchone()[0],2)


    def test_key_read_only_expiry_and_scope(self):
        key=self.call("POST","/keys",{"name":"Lecture","scope":"read","valid_days":1})
        h={"Authorization":"Bearer "+key["token"]}
        self.assertEqual(self.client.get(f"/api/w/{self.w}/overview",headers=h).status_code,200)
        self.assertEqual(self.client.get("/api/me",headers=h).json()["workspaces"][0]["role"],"viewer")
        self.assertEqual(self.client.post(f"/api/w/{self.w}/contacts",headers=h,json={"email":"new@example.invalid"}).status_code,403)
        self.call("POST","/keys",{"name":"Invalid","valid_days":366},422)
        with core.tx() as conn:conn.execute("UPDATE api_keys SET expires=? WHERE id=?",(core.stamp(core.now()-timedelta(seconds=1)),key["id"]))
        self.assertEqual(self.client.get(f"/api/w/{self.w}/overview",headers=h).status_code,401)
        self.assertEqual(self.call("GET","/keys")[0]["expired"],1)

    def test_key_revocation_during_generation(self):
        c,p,m=self.setup_draft()
        p2=self.call("POST","/campaigns",{"name":"Deuxième","objective":"Test"})["id"]
        key=self.call("POST","/keys",{"name":"Intégration"})
        def revoke(*args,**kwargs):
            with core.tx(immediate=True) as conn:conn.execute("UPDATE api_keys SET revoked=1 WHERE id=?",(key["id"],))
            return "Sujet","Brouillon"
        with patch("app.ai.generate",side_effect=revoke):
            r=self.client.post(f"/api/w/{self.w}/messages",headers={"Authorization":"Bearer "+key["token"]},json={"campaign_id":p2,"contact_id":c,"generate":True})
        self.assertEqual(r.status_code,401)
        with core.tx() as conn:self.assertEqual(conn.execute("SELECT count(*) FROM messages WHERE campaign_id=?",(p2,)).fetchone()[0],0)

    def test_workspace_dispatch_pause_revalidates(self):
        _,_,m=self.setup_draft()
        self.approve(m)
        self.assertEqual(self.call("PUT","/dispatch",{"paused":True,"confirmed":True})["revoked_approvals"],1)
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
        self.assertTrue(self.call("GET","/settings")["dispatch_paused"])
        x=self.call("GET",f"/messages/{m}/preview")
        data={"scheduled":core.stamp(),"confirmed":True,"reviewed_body":x["body"],"reviewed_subject":x["subject"],"reviewed_sender":x["sender"],"reviewed_sender_name":x["sender_name"],"reviewed_recipient":x["recipient"],"reviewed_mode":"simulation"}
        self.call("POST",f"/messages/{m}/approve",data,409)
        worker.run_once()
        self.call("PUT","/dispatch",{"paused":False,"confirmed":True})
        worker.run_once()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
        self.approve(m);worker.run_once()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"simulated")

    def test_identity_change_revokes_queued_approval(self):
        _,_,m=self.setup_draft(); self.approve(m)
        settings=self.call("GET","/settings")
        self.assertEqual(self.call("PUT","/settings",settings)["revoked_approvals"],0)
        settings["signature"]="Nouvelle signature"
        self.assertEqual(self.call("PUT","/settings",settings)["revoked_approvals"],1)
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
        worker.run_once()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")

    def test_worker_rechecks_pause_and_identity_after_claim(self):
        _,_,m=self.setup_draft()
        os.environ["SEND_MODE"]="live";self.approve(m)
        original=worker.claim_next
        def pause_after_claim(w):
            message=original(w)
            if message:
                with core.tx(immediate=True) as conn:conn.execute("UPDATE workspaces SET dispatch_paused=1 WHERE id=?",(w,))
            return message
        with patch("app.worker.mailbox",return_value={"live_enabled":True,"email":"company@example.org","imap_host":"localhost","imap_user":"test"}),patch("app.worker.sync_inbox",return_value=True),patch("app.worker.claim_next",side_effect=pause_after_claim),patch("app.worker.send_smtp") as send:
            worker.process_workspace(self.w);send.assert_not_called()
        self.assertEqual(self.call("GET","/messages")[0]["status"],"draft")
        self.assertIsNone(self.call("GET","/messages")[0]["attempted_at"])


    def test_learning_uses_most_recent_review_for_each_message(self):
        _,p,m=self.setup_draft()
        self.call("POST","/feedback",{"message_id":m,"rating":1,"note":"Ancienne consigne"})
        self.call("POST","/feedback",{"message_id":m,"rating":-1,"note":"Correction récente"})
        with core.tx() as conn:
            notes=core.feedback_context(conn,self.w,p)
            self.assertEqual(len(notes),1)
            self.assertEqual(notes[0]["note"],"Correction récente")
        self.assertEqual(len(self.call("GET","/feedback")),2)

    def test_pending_queue_bound_per_workspace(self):
        c,p,_=self.setup_draft()
        other=self.call("POST","/campaigns",{"name":"Other","objective":"Test"})["id"]
        with core.tx() as conn:
            for i in range(100):
                cid=conn.execute("INSERT INTO contacts(workspace_id,email,verified,created) VALUES(?,?,1,?)",(self.w,f"fixture-{i}@example.invalid",core.stamp())).lastrowid
                conn.execute("INSERT INTO draft_jobs(workspace_id,campaign_id,contact_id,created) VALUES(?,?,?,?)",(self.w,p,cid,core.stamp()))
        self.call("POST","/draft-jobs",{"campaign_id":other,"contact_ids":[c]},429)
        with core.tx() as conn:self.assertEqual(conn.execute("SELECT count(*) FROM draft_jobs").fetchone()[0],100)

    def test_health_reports_unavailable_for_outdated_schema(self):
        self.assertEqual(self.client.get("/health").status_code,200)
        with core.tx() as conn:conn.execute("PRAGMA user_version=3")
        self.assertEqual(self.client.get("/health").status_code,503)
        core.init_db()
        self.assertEqual(self.client.get("/health").status_code,200)

if __name__=="__main__": unittest.main()
