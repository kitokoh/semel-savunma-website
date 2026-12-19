"""Read only Semel Maildirs. Submit via the existing local Postfix socket."""
import json
import os
import re
import smtplib
import socket
import socketserver
import sqlite3
import uuid
from datetime import datetime, timezone
from email import policy
from email.message import EmailMessage
from email.parser import BytesParser
from email.utils import formatdate, parseaddr
from http.server import BaseHTTPRequestHandler
from pathlib import Path

MAIL = Path("/mail")
STATE = Path("/state")
SMTP = Path("/relay/smtp.sock")
API = Path("/bridge/mail.sock")
LOGS = [Path("/logs/previous"), Path("/logs/current")]
ACCOUNTS = ("info", "contact")
DOMAIN = "@semelsavunma.com.tr"


def identity(value):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, value))


def addresses(msg, field):
    return [a.addr_spec for h in msg.get_all(field, []) for a in getattr(h, "addresses", [])]


def contents(raw, full):
    msg = BytesParser(policy=policy.default).parsebytes(raw, headersonly=not full)
    row = {"from": str(msg.get("From", "")), "to": addresses(msg, "To"),
           "subject": str(msg.get("Subject", "")), "reply_to": addresses(msg, "Reply-To"),
           "message_id": str(msg.get("Message-ID", ""))}
    if full:
        part = msg.get_body(preferencelist=("plain", "html"))
        if part and part.get_content_maintype() == "text":
            try:
                body = part.get_content()
            except (LookupError, UnicodeError):
                body = (part.get_payload(decode=True) or b"").decode(errors="replace")
            row["html" if part.get_content_subtype() == "html" else "text"] = body[:500000]
    return row


def files(account, folder):
    base = MAIL / account
    if not base.is_dir():
        raise FileNotFoundError()
    for box in [base, *base.glob(".*")]:
        if not box.is_dir() or box.is_symlink():
            continue
        sent = box.name.lower() in (".sent", ".sent messages", ".sent items", ".envoyés", ".gönderilmiş")
        if (folder == "sent") != sent:
            continue
        for sub in ("new", "cur"):
            directory = box / sub
            if not directory.is_dir() or directory.is_symlink():
                continue
            for f in directory.iterdir():
                if not f.is_symlink() and f.is_file():
                    key = identity(account + "/" + box.name + "/" + f.name.split(":")[0])
                    yield {"id": key, "created_at": datetime.fromtimestamp(f.stat().st_mtime, timezone.utc).isoformat(),
                           "last_event": box.name.lstrip(".") if box != base else "INBOX", "_file": f}


def deliveries():
    senders, events = {}, {}
    for path in LOGS:
        if not path.is_file():
            continue
        with path.open(errors="replace") as stream:
            for line in stream:
                m = re.search(r"postfix/(\w+)\[\d+\]: ([A-Za-z0-9]+): (from|to)=<([^>]*)>", line)
                if not m:
                    continue
                service, queue, kind, address = m.groups()
                if kind == "from":
                    senders[queue] = address.lower()
                elif service in {"smtp", "lmtp", "virtual", "local"} and queue in senders:
                    status = re.search(r"\bstatus=(\w+)", line)
                    if status:
                        events[(queue, address)] = (senders[queue], status[1], line.split()[0])
    return events


def rows(db, account, folder):
    result = list(files(account, folder))
    if folder == "sent":
        events = deliveries()
        known = set()
        for key, stamp, dest, subject, queue, status in db.execute(
                "select id,stamp,dest,subject,queue,status from sent where account=?", (account,)):
            known.add((queue, dest))
            event = events.get((queue, dest))
            if event and event[0] != account + DOMAIN:
                event = None
            if event and status != event[1]:
                db.execute("update sent set status=? where id=?", (event[1], key))
            result.append({"id": key, "created_at": stamp, "from": account + DOMAIN,
                           "to": [dest], "subject": subject, "last_event": event[1] if event else status})
        db.commit()
        for (queue, dest), (sender, status, stamp) in events.items():
            if sender == account + DOMAIN and (queue, dest) not in known:
                result.append({"id": identity(queue + dest), "created_at": stamp, "from": sender,
                               "to": [dest], "subject": "", "last_event": status, "logOnly": True})
    return sorted(result, key=lambda r: (r["created_at"], r["id"]), reverse=True)


class Relay(smtplib.SMTP):
    def _get_socket(self, host, port, timeout):
        sock = socket.socket(socket.AF_UNIX)
        sock.settimeout(timeout)
        sock.connect(str(SMTP))
        return sock

    def data(self, msg):
        code, reply = super().data(msg)
        match = re.search(rb"queued as ([A-Za-z0-9]+)", reply)
        self.queue = match[1].decode() if match else ""
        return code, reply


def submit(db, account, data):
    key = str(uuid.UUID(data["nonce"]))
    dest, subject, body = data["to"], data["subject"], data["body"]
    if not re.fullmatch(r"[^<>\s,;@]+@[^<>\s,;@]+", dest) or parseaddr(dest)[1] != dest:
        raise ValueError()
    prior = db.execute("select account,dest,subject,body,status from sent where id=?", (key,)).fetchone()
    if prior:
        if prior[:4] == (account, dest, subject, body) and prior[4] != "unknown":
            return {"id": key}
        raise ValueError()
    msg = EmailMessage(policy=policy.SMTP)
    msg["From"], msg["To"], msg["Subject"] = account + DOMAIN, dest, subject
    msg["Date"], msg["Message-ID"] = formatdate(usegmt=True), "<" + key + DOMAIN + ">"
    if data.get("messageId"):
        msg["In-Reply-To"] = msg["References"] = data["messageId"]
    msg.set_content(body, cte="quoted-printable")
    stamp = datetime.now(timezone.utc).isoformat()
    with Relay(timeout=15, local_hostname="mail.semelsavunma.com.tr") as relay:
        code, _ = relay.connect("localhost")
        if code != 220:
            raise ConnectionError()
        db.execute("insert into sent values (?,?,?,?,?,?,?,?)",
                   (key, account, stamp, dest, subject, body, "", "unknown"))
        db.commit()
        try:
            relay.send_message(msg, from_addr=account + DOMAIN, to_addrs=[dest])
        except (smtplib.SMTPResponseException, smtplib.SMTPRecipientsRefused):
            db.execute("delete from sent where id=?", (key,))
            db.commit()
            raise
        db.execute("update sent set queue=?,status='queued' where id=?", (relay.queue, key))
        db.commit()
    return {"id": key}


def handle(db, data):
    account = data["account"]
    if account not in ACCOUNTS:
        raise ValueError()
    if data["action"] == "send":
        return submit(db, account, data)
    items = rows(db, account, data["folder"])
    if data["action"] == "read":
        row = next(r for r in items if r["id"] == data["id"])
        page = [row]
    else:
        start = next((i+1 for i,r in enumerate(items) if r["id"] == data.get("after")), 0)
        page = items[start:start+25]
    for row in page:
        full = data["action"] == "read"
        path = row.pop("_file", None)
        if path:
            try:
                with path.open("rb") as stream:
                    row.update(contents(stream.read(12_000_000 if full else 65536), full))
            except (ValueError, IndexError, UnicodeError, LookupError, RecursionError):
                row.update({"from": "", "subject": "[MIME]", "to": []})
        elif full and not row.get("logOnly"):
            row["text"] = db.execute("select body from sent where id=?", (row["id"],)).fetchone()[0]
    if data["action"] == "read":
        return page[0]
    return {"data": page, "has_more": len(items) > start + 25}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        try:
            n = int(self.headers["Content-Length"])
            if not 0 < n <= 400000:
                raise ValueError()
            result = handle(self.server.db, json.loads(self.rfile.read(n)))
            payload = json.dumps(result).encode()
        except Exception:
            self.server.db.rollback()
            self.send_error(502)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def database():
    db = sqlite3.connect(STATE / "sent.sqlite3")
    db.execute("create table if not exists sent (id text primary key, account text, stamp text, "
               "dest text, subject text, body text, queue text, status text)")
    return db


if __name__ == "__main__":
    os.umask(0o077)
    owner = (MAIL / "info").stat()
    os.chown(STATE, owner.st_uid, owner.st_gid)
    API.unlink(missing_ok=True)
    with socketserver.UnixStreamServer(str(API), Handler) as server:
        os.chown(API, owner.st_uid, 1000)
        API.chmod(0o660)
        os.setgroups([SMTP.stat().st_gid, LOGS[-1].stat().st_gid])
        os.setgid(owner.st_gid)
        os.setuid(owner.st_uid)
        server.db = database()
        server.serve_forever()

