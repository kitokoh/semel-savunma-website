"""Delivery events use synthetic messages only; no Internet email."""
import os,tempfile,unittest,smtplib
from pathlib import Path
from unittest.mock import patch
from app import core,delivery,worker,analytics,jobs

def dsn(action="failed",status="5.1.1",recipient="recipient@example.invalid",original="<original@example.invalid>",external="<dsn@example.invalid>"):
    return (f"From: daemon@example.invalid\r\nMessage-ID: {external}\r\nMIME-Version: 1.0\r\n"
       "Content-Type: multipart/report; report-type=delivery-status; boundary=dsn\r\n\r\n"
       "--dsn\r\nContent-Type: text/plain\r\n\r\nSynthetic delivery notice.\r\n"
       "--dsn\r\nContent-Type: message/delivery-status\r\n\r\nReporting-MTA: dns; test.example.invalid\r\n\r\n"
       f"Final-Recipient: rfc822; {recipient}\r\nAction: {action}\r\nStatus: {status}\r\n\r\n"
       "--dsn\r\nContent-Type: message/rfc822\r\n\r\n"
       f"From: sender@example.invalid\r\nTo: {recipient}\r\nMessage-ID: {original}\r\nSubject: Local test\r\n\r\nSynthetic original.\r\n--dsn--\r\n").encode()

class DeliveryTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.old=core.DATABASE;core.DATABASE=Path(self.tmp.name)/"test.db";core.init_db()
        with core.tx() as c:
            self.w=c.execute("INSERT INTO workspaces(name,sender_name,sender_email,signature) VALUES('CML','CML','sender@example.invalid','Signature')").lastrowid
            self.w2=c.execute("INSERT INTO workspaces(name) VALUES('Other')").lastrowid
            self.u=c.execute("INSERT INTO users(email,password,superadmin) VALUES('admin@example.invalid','test',1)").lastrowid
            self.contact=c.execute("INSERT INTO contacts(workspace_id,email,verified,created) VALUES(?,'recipient@example.invalid',1,?)",(self.w,core.stamp())).lastrowid
            self.campaign=c.execute("INSERT INTO campaigns(workspace_id,name,objective,auto_followup,created) VALUES(?,'Test','Test',1,?)",(self.w,core.stamp())).lastrowid
            self.m=c.execute("INSERT INTO messages(workspace_id,campaign_id,contact_id,subject,body,status,sent_at,message_id,created) VALUES(?,?,?,'Local','Message','sent',?,'<original@example.invalid>',?)",(self.w,self.campaign,self.contact,core.stamp(core.now()-core.timedelta(days=8)),core.stamp())).lastrowid
    def tearDown(self):
        core.DATABASE=self.old;self.tmp.cleanup()
    def test_permanent_dsn_exact_correlation(self):
        # Wrong workspace, wrong recipient and wrong message identity cannot be applied.
        self.assertEqual(delivery.record_dsn(self.w2,delivery.parse_dsn(dsn())),0)
        self.assertEqual(delivery.record_dsn(self.w,delivery.parse_dsn(dsn(recipient="different@example.invalid"))),0)
        self.assertEqual(delivery.record_dsn(self.w,delivery.parse_dsn(dsn(original="<unknown@example.invalid>"))),0)
        events=delivery.parse_dsn(dsn());self.assertEqual(len(events),1)
        self.assertEqual(delivery.record_dsn(self.w,events),1)
        self.assertEqual(delivery.record_dsn(self.w,events),0)
        with core.tx() as c:
            status=c.execute("SELECT status,sent_at FROM messages WHERE id=?",(self.m,)).fetchone()
            self.assertEqual(status["status"],"bounced");self.assertTrue(status["sent_at"])
            self.assertTrue(core.is_suppressed(c,self.w,"recipient@example.invalid"))
            metric=analytics.campaign_metrics(c,self.w)[0]
            self.assertEqual(metric["smtp_accepted"],1)
            self.assertEqual(metric["bounced"],1)
        jobs.enqueue_followups(self.w)
        with core.tx() as c:self.assertEqual(c.execute("SELECT count(*) FROM draft_jobs").fetchone()[0],0)
    def test_delay_then_delivered_signal(self):
        events=delivery.parse_dsn(dsn("delayed","4.2.0"))
        self.assertEqual(delivery.record_dsn(self.w,events),1)
        jobs.enqueue_followups(self.w)
        with core.tx() as c:
            self.assertTrue(core.delivery_held(c,self.w,self.contact))
            self.assertEqual(c.execute("SELECT count(*) FROM draft_jobs").fetchone()[0],0)
        self.assertEqual(delivery.record_dsn(self.w,delivery.parse_dsn(dsn("delivered","2.0.0",external="<later@example.invalid>"))),1)
        with core.tx() as c:self.assertFalse(core.delivery_held(c,self.w,self.contact))
        jobs.enqueue_followups(self.w)
        with core.tx() as c:self.assertEqual(c.execute("SELECT count(*) FROM draft_jobs").fetchone()[0],1)
    def test_unstructured_or_inconsistent_message_never_becomes_dsn(self):
        self.assertIsNone(delivery.parse_dsn(b"From: test@example.invalid\r\nSubject: Delivery failed\r\n\r\nFailure"))
        self.assertEqual(delivery.parse_dsn(dsn("failed","4.1.0")),[])
    def test_smtp_definitive_refusal_counts_attempt_and_no_retry(self):
        with core.tx() as c:
            c.execute("UPDATE messages SET status='queued',scheduled=?,approval_mode='live',approved_by=?,final_body=?,from_email='sender@example.invalid',from_name='CML',sent_at=NULL,message_id=NULL WHERE id=?",(core.stamp(),self.u,core.final_copy("Message",{"signature":"Signature","language":"fr"}),self.m))
        with patch.dict(os.environ,{"SEND_MODE":"live"}),patch("app.worker.mailbox",return_value={"live_enabled":True,"email":"sender@example.invalid","imap_host":"localhost","imap_user":"test"}),patch("app.worker.sync_inbox",return_value=True),patch("app.worker.send_smtp",side_effect=smtplib.SMTPRecipientsRefused({"recipient@example.invalid":(550,b"synthetic")})) as send:
            worker.process_workspace(self.w);worker.process_workspace(self.w)
            self.assertEqual(send.call_count,1)
        with core.tx() as c:
            m=c.execute("SELECT status,attempted_at,sent_at FROM messages WHERE id=?",(self.m,)).fetchone()
            self.assertEqual(m["status"],"rejected");self.assertTrue(m["attempted_at"]);self.assertIsNone(m["sent_at"])
            self.assertTrue(core.is_suppressed(c,self.w,"recipient@example.invalid"))
            metric=analytics.campaign_metrics(c,self.w)[0]
            self.assertEqual(metric["attempts"],1);self.assertEqual(metric["smtp_accepted"],0);self.assertEqual(metric["refused"],1)
