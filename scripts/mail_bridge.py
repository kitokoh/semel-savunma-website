"""Read only Semel Maildirs. Submit via the existing local Postfix socket."""
import csv
import io
import json
import os
import re
import smtplib
import socket
import socketserver
import sqlite3
import stat
import time
import uuid
from datetime import datetime, timezone
from email import errors, policy
from email.message import EmailMessage
from email.parser import BytesHeaderParser, BytesParser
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
CONTACT_STATES = ("new", "reviewed", "archived")
CONTACT_CLASSES = ("general", "administrative", "team", "other")
CONTACT_PAGE = 25
CONTACT_EXPORT_LIMIT = 5000
MAX_HEADER_BYTES = 65536
MAX_HEADER_LINE_BYTES = 1000
# Apply a small overlap to survive a Maildir new → cur move mid scan.
SYNC_OVERLAP_NS = 120 * 10**9


def identity(value):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, value))


def addresses(msg, field):
    return [a.addr_spec for h in msg.get_all(field, []) for a in getattr(h, "addresses", [])]


def contact_address(value):
    # Normalize consistently across observations. Do not collapse dots or +tags,
    # guess an address from a display name, or use the Reply-To registry.
    email = value.strip().lower()
    if len(email) > 254 or not re.fullmatch(
            r"[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+", email):
        return None
    local, domain = email.split("@")
    if (domain == DOMAIN[1:] or domain.endswith("." + DOMAIN[1:]) or local.startswith(".")
            or local.endswith(".") or ".." in local or
            re.fullmatch(r"(?:mailer[._-]?daemon|postmaster|no[._-]?reply|do[._-]?not[._-]?reply|"
                         r"bounce(?:s)?|delivery[._-]?status)(?:[+._-].*)?", local)):
        return None
    if any(part.startswith("-") or part.endswith("-") or len(part) > 63 for part in domain.split(".")):
        return None
    return email


def observed_sender(path, expected):
    # Open the concrete file without following a symlink, then check that it
    # is still the expected regular Maildir entry. Only keep bounded headers.
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb", buffering=0) as stream:
        current = os.fstat(stream.fileno())
        if not stat.S_ISREG(current.st_mode) or (current.st_dev, current.st_ino) != expected:
            return None
        length, lines = 0, []
        while length < MAX_HEADER_BYTES:
            line = stream.readline(min(MAX_HEADER_BYTES - length, MAX_HEADER_LINE_BYTES))
            if line in (b"\r\n", b"\n"):
                break
            if not line.endswith(b"\n") or length + len(line) >= MAX_HEADER_BYTES:
                return None
            if not (re.match(rb"[!-9;-~]+:", line) or
                    (lines and line.startswith((b" ", b"\t")))):
                return None
            lines.append(line)
            length += len(line)
        else:
            return None
    msg = BytesHeaderParser(policy=policy.default).parsebytes(b"".join(lines))
    if (str(msg.get("Auto-Submitted", "no")).strip().lower() != "no"
            or str(msg.get("Precedence", "")).strip().lower() in ("bulk", "junk", "list", "auto_reply", "auto-reply")
            or any(msg.get(h) is not None for h in ("List-Id", "List-Unsubscribe", "X-Failed-Recipients"))
            or (msg.get("Return-Path") is not None and str(msg["Return-Path"]).strip() == "<>")
            or msg.get_content_type() == "multipart/report"):
        return None
    fields = msg.get_all("From", [])
    if len(fields) != 1 or fields[0].defects:
        return None
    senders = getattr(fields[0], "addresses", ())
    return contact_address(senders[0].addr_spec) if len(senders) == 1 else None


def observe(db, rows):
    if rows:
        db.executemany("""
            insert into address_book(email, first_seen, received, sent) values (?,?,?,?)
            on conflict(email) do update set
              first_seen = min(address_book.first_seen, excluded.first_seen),
              received = nullif(max(coalesce(address_book.received, 0), coalesce(excluded.received, 0)), 0),
              sent = nullif(max(coalesce(address_book.sent, 0), coalesce(excluded.sent, 0)), 0)
        """, rows)


def remember_recipient(db, account, dest, stamp):
    address = contact_address(dest)
    if address:
        try:
            seen = int(datetime.fromisoformat(stamp).timestamp() * 1000)
            activated, = db.execute("select started from address_book_sync where account=?", (account,)).fetchone()
            if seen >= activated // 10**6:
                with db:
                    observe(db, [(address, seen, None, seen)])
        except (sqlite3.Error, ValueError):
            # SMTP has already accepted the message. A bookkeeping fault must
            # never report send failure or encourage a duplicate send.
            pass


class InboxScan:
    """Periodic scanner, independent of webpage/API requests. No body parsing."""

    def __init__(self, db, account, now_ns=None):
        self.account = account
        started, checkpoint = db.execute(
            "select started, checkpoint from address_book_sync where account=?", (account,)).fetchone()
        self.minimum = max(started, checkpoint - SYNC_OVERLAP_NS)
        self.through = time.time_ns() if now_ns is None else now_ns
        self.entries = self._entries()

    def _entries(self):
        base = MAIL / self.account
        if not base.is_dir() or base.is_symlink():
            raise FileNotFoundError()
        for sub in ("new", "cur"):
            directory = base / sub
            if directory.is_symlink() or not directory.is_dir():
                continue
            with os.scandir(directory) as entries:
                yield from entries

    def slice(self, db, limit=32, time_budget=0.045):
        rows = {}
        done = False
        finish = time.monotonic() + time_budget
        for i in range(limit):
            if i and time.monotonic() >= finish:
                break
            entry = next(self.entries, None)
            if entry is None:
                done = True
                break
            try:
                metadata = entry.stat(follow_symlinks=False)
                if not stat.S_ISREG(metadata.st_mode) or metadata.st_mtime_ns < self.minimum:
                    continue
                email = observed_sender(entry.path, (metadata.st_dev, metadata.st_ino))
            except FileNotFoundError:
                # Maildirs move messages atomically, so a disappearance here
                # is normal. The overlap handles a move across scan boundaries.
                continue
            except (ValueError, IndexError, UnicodeError, LookupError, RecursionError, errors.MessageError):
                continue
            if email:
                ms = metadata.st_mtime_ns // 10**6
                first, latest = rows.get(email, (ms, ms))
                rows[email] = min(first, ms), max(latest, ms)
        # On a database error the worker discards the active iterator, so the
        # cursor cannot skip a batch that failed to persist.
        with db:
            observe(db, [(email, first, latest, None) for email, (first, latest) in rows.items()])
            if done:
                db.execute("update address_book_sync set checkpoint=max(checkpoint, ?) where account=?",
                           (self.through, self.account))
        return done

    def close(self):
        self.entries.close()


def filtered_contacts(data):
    state = data.get("state", "active")
    if state not in ("active", "all", *CONTACT_STATES):
        raise ValueError()
    search = data.get("q", "").lower().strip()
    if len(search) > 180:
        raise ValueError()
    where = ["instr(email, ?) > 0"] if search else ["1=1"]
    args = [search] if search else []
    if state == "active":
        where.append("status != 'archived'")
    elif state != "all":
        where.append("status = ?")
        args.append(state)
    return " and ".join(where), args


def csv_cell(value):
    value = str(value)
    if value.lstrip().startswith(("=", "+", "-", "@")) or value.startswith(("\t", "\r", "\n")):
        return "'" + value
    return value


def contact_action(db, data):
    action = data["action"]
    if action == "contactsUpdate":
        address, state, category = data["email"], data["status"], data["category"]
        if contact_address(address) != address or state not in CONTACT_STATES or category not in CONTACT_CLASSES:
            raise ValueError()
        with db:
            updated = db.execute("update address_book set status=?, category=? where email=?",
                                 (state, category, address)).rowcount
        return {"ok": bool(updated)}
    where, args = filtered_contacts(data)
    if action == "contactsExport":
        # CSV is downloaded only by the admin; no mail or mailing-list data.
        query = ("select email, status, category, received is not null, sent is not null "
                 "from address_book where " + where + " order by email limit ?")
        rows = db.execute(query, [*args, CONTACT_EXPORT_LIMIT + 1]).fetchall()
        if len(rows) > CONTACT_EXPORT_LIMIT:
            return {"too_many": True}
        output = io.StringIO(newline="")
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)
        writer.writerow(("email", "status", "category", "inbox_sender_unverified", "sent_to"))
        writer.writerows(tuple(csv_cell(v) for v in row) for row in rows)
        return {"csv": output.getvalue()}
    if action == "contactsList":
        offset = data.get("offset", 0)
        if type(offset) is not int or not 0 <= offset <= 100000:
            raise ValueError()
        query = ("select email, status, category, first_seen, received, sent from address_book where " + where +
                 " order by max(coalesce(received, 0), coalesce(sent, 0)) desc, email limit ? offset ?")
        rows = db.execute(query, [*args, CONTACT_PAGE + 1, offset]).fetchall()
        keys = ("email", "status", "category", "first_seen", "received", "sent")
        return {"data": [dict(zip(keys, row)) for row in rows[:CONTACT_PAGE]], "has_more": len(rows) > CONTACT_PAGE}
    raise ValueError()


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
    prior = db.execute("select account,dest,subject,body,status,stamp from sent where id=?", (key,)).fetchone()
    if prior:
        if prior[:4] == (account, dest, subject, body) and prior[4] != "unknown":
            remember_recipient(db, account, dest, prior[5])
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
        remember_recipient(db, account, dest, stamp)
    return {"id": key}


def handle(db, data):
    if data.get("action") in ("contactsList", "contactsUpdate", "contactsExport"):
        return contact_action(db, data)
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


class MailServer(socketserver.UnixStreamServer):
    def __init__(self, *args):
        super().__init__(*args)
        self.scans = {}
        self.next_scan = {account: 0 for account in ACCOUNTS}

    def service_actions(self):
        for account in ACCOUNTS:
            now = time.monotonic()
            if self.next_scan[account] > now:
                continue
            try:
                if account not in self.scans:
                    self.scans[account] = InboxScan(self.db, account)
                if not self.scans[account].slice(self.db):
                    # Remain responsive to mailbox users even on a large inbox.
                    self.next_scan[account] = now + 0.5
                    continue
            except (OSError, sqlite3.Error):
                # Filenames can include address-like data; don't log them.
                pass
            scan = self.scans.pop(account, None)
            if scan:
                scan.close()
            self.next_scan[account] = now + 60


def database():
    db = sqlite3.connect(STATE / "sent.sqlite3", timeout=0.2)
    db.execute("create table if not exists sent (id text primary key, account text, stamp text, "
               "dest text, subject text, body text, queue text, status text)")
    with db:
        db.execute("create table if not exists address_book (email text primary key, "
                   "status text not null default 'new', category text not null default 'general', "
                   "first_seen integer not null, received integer, sent integer)")
        db.execute("create table if not exists address_book_sync (account text primary key, "
                   "started integer not null, checkpoint integer not null)")
        now = time.time_ns()
        db.executemany("insert or ignore into address_book_sync values (?,?,?)",
                       [(account, now, now) for account in ACCOUNTS])
    return db


if __name__ == "__main__":
    os.umask(0o077)
    owner = (MAIL / "info").stat()
    os.chown(STATE, owner.st_uid, owner.st_gid)
    API.unlink(missing_ok=True)
    with MailServer(str(API), Handler) as server:
        os.chown(API, owner.st_uid, 1000)
        API.chmod(0o660)
        os.setgroups([SMTP.stat().st_gid, LOGS[-1].stat().st_gid])
        os.setgid(owner.st_gid)
        os.setuid(owner.st_uid)
        server.db = database()
        server.serve_forever()
