"""Read only Semel Maildirs. Submit via the existing local Postfix socket."""
import base64
import binascii
import csv
import hashlib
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
import unicodedata
import uuid
from datetime import datetime, timezone
from email import errors, policy
from email.message import EmailMessage
from email.parser import BytesHeaderParser, BytesParser
from email.utils import formataddr, formatdate, parseaddr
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
CONTACT_IMPORT_BYTES = 2_500_000
CONTACT_IMPORT_ROWS = 5000
CONTACT_RELATIONS = ("unknown", "customer", "prospect", "supplier", "carrier", "administrative", "replacement", "automated")
ATTACHMENT_COUNT = 3
ATTACHMENT_BYTES = 3 * 1024 * 1024
ATTACHMENT_TOTAL = 5 * 1024 * 1024
REQUEST_BYTES = 7_800_000
OTHER_REQUEST_BYTES = 3_500_000
MAIL_READ_BYTES = 12_000_000
# RFC 2045 §6.7: quoted-printable may use three characters per raw byte
# plus soft line breaks. Give common 72–76-column encoders room within
# the existing whole-message cap; actual file limits are on decoded bytes.
QUOTED_PRINTABLE_PART_BYTES = min(
    MAIL_READ_BYTES, 3 * ATTACHMENT_BYTES + ((3 * ATTACHMENT_BYTES + 71) // 72) * 3 + 2,
)
MIME_PARTS_LIMIT = 64
ATTACHMENT_TYPES = {".pdf": "application/pdf", ".png": "image/png",
                    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".txt": "text/plain"}

class AttachmentError(ValueError):
    def __init__(self, reason="ATTACHMENT_FORMAT", status=415):
        super().__init__(reason)
        self.reason, self.status = reason, status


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


def import_header(value):
    normalized = unicodedata.normalize("NFKD", str(value).strip().casefold())
    normalized = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "", normalized)


def import_timestamp(value):
    value = str(value or "").strip()
    if not value:
        return None
    try:
        stamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if stamp.tzinfo is None:
            stamp = stamp.replace(tzinfo=timezone.utc)
        return int(stamp.timestamp() * 1000)
    except (TypeError, ValueError, OverflowError):
        return None


def parse_contact_import(name, content):
    """Parse an explicit admin upload in memory; never stores source content."""
    if not isinstance(name, str) or len(name) > 128 or not isinstance(content, str):
        raise ValueError("CONTACT_IMPORT_FORMAT")
    raw = content.encode("utf-8")
    if not raw or len(raw) > CONTACT_IMPORT_BYTES or "\x00" in content:
        raise ValueError("CONTACT_IMPORT_SIZE")
    suffix = Path(name.replace("\\", "/")).name.lower().rsplit(".", 1)[-1]
    if suffix not in ("csv", "vcf"):
        raise ValueError("CONTACT_IMPORT_FORMAT")
    rows = []
    invalid = 0
    if suffix == "vcf":
        unfolded = re.sub(r"\r?\n[ \t]", "", content)
        for line in unfolded.splitlines():
            if re.match(r"^(?:[A-Za-z0-9-]+\.)?EMAIL(?:;[^:]*)?:", line, re.I):
                address = line.split(":", 1)[1].strip()
                normalized = contact_address(address)
                if normalized:
                    rows.append({"email": normalized, "first_seen": None, "last_seen": None,
                                 "received": None, "sent": None, "received_count": None, "sent_count": None})
                else:
                    invalid += 1
    else:
        try:
            sample = content[:8192]
            try:
                dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
            except csv.Error:
                # Short records can confuse delimiter detection across the file.
                try:
                    dialect = csv.Sniffer().sniff(sample.splitlines()[0], delimiters=",;\t")
                except csv.Error:
                    dialect = csv.excel
            reader = csv.DictReader(io.StringIO(content, newline=""), dialect=dialect)
            if not reader.fieldnames:
                raise ValueError("CONTACT_IMPORT_HEADERS")
            headers = {import_header(header): header for header in reader.fieldnames if header}
            email_key = next((headers[key] for key in ("email", "emailaddress", "email1value", "adresseelectronique", "adresseemail", "courriel", "mail", "address", "eposta", "epostaadresi") if key in headers), None)
            if not email_key:
                raise ValueError("CONTACT_IMPORT_HEADERS")
            first_key = next((headers[key] for key in ("firstseenutc", "firstseen", "datefirstseen") if key in headers), None)
            last_key = next((headers[key] for key in ("lastseenutc", "lastseen") if key in headers), None)
            received_key = next((headers[key] for key in ("lastreceivedutc", "lastreceived") if key in headers), None)
            sent_key = next((headers[key] for key in ("lastsentutc", "lastsent") if key in headers), None)
            received_count_key = next((headers[key] for key in ("receivedheaders", "receivedcount") if key in headers), None)
            sent_count_key = next((headers[key] for key in ("sentheaders", "sentcount") if key in headers), None)
            def count_value(value):
                try:
                    number = int(str(value).strip())
                    return number if 0 <= number <= 10_000_000 else None
                except (TypeError, ValueError):
                    return None
            for row in reader:
                if len(rows) + invalid >= CONTACT_IMPORT_ROWS:
                    raise ValueError("CONTACT_IMPORT_ROWS")
                normalized = contact_address(row.get(email_key) or "")
                if not normalized:
                    invalid += 1
                    continue
                rows.append({"email": normalized, "first_seen": import_timestamp(row.get(first_key)) if first_key else None,
                             "last_seen": import_timestamp(row.get(last_key)) if last_key else None,
                             "received": import_timestamp(row.get(received_key)) if received_key else None,
                             "sent": import_timestamp(row.get(sent_key)) if sent_key else None,
                             "received_count": count_value(row.get(received_count_key)) if received_count_key else None,
                             "sent_count": count_value(row.get(sent_count_key)) if sent_count_key else None})
        except csv.Error as exc:
            raise ValueError("CONTACT_IMPORT_FORMAT") from exc
    if len(rows) + invalid > CONTACT_IMPORT_ROWS:
        raise ValueError("CONTACT_IMPORT_ROWS")
    deduplicated = {}
    duplicates = 0
    for row in rows:
        previous = deduplicated.get(row["email"])
        if previous:
            duplicates += 1
            for field in ("received", "sent", "last_seen", "received_count", "sent_count"):
                values = [value for value in (previous[field], row[field]) if value is not None]
                previous[field] = max(values) if values else None
            values = [value for value in (previous["first_seen"], row["first_seen"]) if value is not None]
            previous["first_seen"] = min(values) if values else None
        else:
            deduplicated[row["email"]] = dict(row)
    return sorted(deduplicated.values(), key=lambda row: row["email"]), {"invalid": invalid, "duplicates": duplicates}


def inbox_notices(db):
    # Return only two opaque sequence counters. No filenames or message headers.
    counts = dict(db.execute("select account, received from mailbox_notice_state"))
    started, = db.execute("select min(started) from mailbox_notice_state").fetchone()
    return {"generation": started // 10**6, **counts}


def remember_inbox_notices(db, account, deliveries):
    added = 0
    for key, modified in deliveries:
        added += db.execute(
            "insert or ignore into mailbox_notice_seen values (?,?,?)",
            (account, key, modified),
        ).rowcount
    if added:
        db.execute("update mailbox_notice_state set received=received+? where account=?", (added, account))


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
        notice_started, = db.execute(
            "select started from mailbox_notice_state where account=?", (account,),
        ).fetchone()
        self.notice_minimum = max(notice_started, self.minimum)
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
        notices = []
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
                if self.notice_minimum <= metadata.st_mtime_ns <= self.through:
                    # The Maildir flag suffix changes when a message is read or
                    # moved from new to cur. Count that delivery just once.
                    token = identity(self.account + "/notice/" + entry.name.split(":", 1)[0])
                    notices.append((token, metadata.st_mtime_ns))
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
            remember_inbox_notices(db, self.account, notices)
            if done:
                db.execute("delete from mailbox_notice_seen where account=? and modified < ?",
                           (self.account, max(self.notice_minimum, self.through - SYNC_OVERLAP_NS)))
                db.execute("update address_book_sync set checkpoint=max(checkpoint, ?) where account=?",
                           (self.through, self.account))
        return done

    def close(self):
        self.entries.close()


def filtered_contacts(data):
    state = data.get("state", "active")
    if state not in ("active", "all", *CONTACT_STATES):
        raise ValueError()
    raw_search = data.get("q", "")
    category = data.get("category")
    if not isinstance(raw_search, str) or len(raw_search) > 180:
        raise ValueError()
    if category is not None and category not in CONTACT_CLASSES:
        raise ValueError()
    search = raw_search.strip().lower()
    where = ["instr(email, ?) > 0"] if search else ["1=1"]
    args = [search] if search else []
    if state == "active":
        where.append("status != 'archived'")
    elif state != "all":
        where.append("status = ?")
        args.append(state)
    if category is not None:
        where.append("category = ?")
        args.append(category)
    return " and ".join(where), args


def csv_cell(value):
    value = str(value)
    if value.lstrip().startswith(("=", "+", "-", "@")) or value.startswith(("\t", "\r", "\n")):
        return "'" + value
    return value


def address_book_ready(db):
    # SQLite schema metadata, not user records. Do not scan, repair, create
    # tables or open a Maildir message to answer a readiness request.
    columns = {row[1] for row in db.execute("pragma table_info(address_book)")}
    return {"email", "status", "category", "first_seen", "received", "sent", "last_seen",
            "received_count", "sent_count", "relationship", "source", "import_batch_id"} <= columns


def contact_action(db, data):
    action = data["action"]
    if action in ("contactsImportPreview", "contactsImport"):
        name, content = data.get("name"), data.get("content")
        entries, stats = parse_contact_import(name, content)
        source_name = Path(name.replace("\\", "/")).name[:128]
        digest = hashlib.sha256((source_name.lower() + "\0" + content).encode("utf-8")).hexdigest()
        emails = [row["email"] for row in entries]
        existing = set()
        for start in range(0, len(emails), 400):
            chunk = emails[start:start + 400]
            if chunk:
                marks = ",".join("?" for _ in chunk)
                existing.update(row[0] for row in db.execute(
                    "select lower(email) from address_book where lower(email) in (" + marks + ")", chunk))
        if action == "contactsImportPreview":
            return {"batch_id": digest, "total": len(entries), "new": len(entries) - len(existing),
                    "existing": len(existing), "invalid": stats["invalid"], "duplicates": stats["duplicates"],
                    "rows": [{"email": row["email"], "first_seen": row["first_seen"],
                              "existing": row["email"] in existing} for row in entries[:100]]}
        actor = data.get("actor", "")
        if not isinstance(actor, str) or len(actor) > 80:
            raise ValueError("CONTACT_IMPORT_ACTOR")
        previous = db.execute("select new_count,existing_count,undone_at from contact_import_batches where id=?",
                              (digest,)).fetchone()
        if previous:
            return {"batch_id": digest, "new": previous[0], "existing": previous[1],
                    "already_imported": True, "undone": previous[2] is not None}
        now = int(datetime.now(timezone.utc).timestamp() * 1000)
        created = 0
        with db:
            db.execute("insert into contact_import_batches values (?,?,?,?,?,?,?, ?, null)",
                       (digest, source_name, actor, now, 0, len(existing), stats["invalid"], stats["duplicates"]))
            for row in entries:
                email = row["email"]
                if email in existing:
                    continue
                first_seen = row["first_seen"] or now
                added = db.execute("insert or ignore into address_book "
                    "(email,status,category,first_seen,last_seen,received,sent,received_count,sent_count,relationship,source,import_batch_id) "
                    "values (?,'new','general',?,?,?,?,?,?,'unknown','history_import',?)",
                    (email, first_seen, row["last_seen"], row["received"], row["sent"],
                     row["received_count"], row["sent_count"], digest)).rowcount
                if added:
                    db.execute("insert into contact_import_items values (?,?,?,?,?,?,?,?)",
                               (digest, email, first_seen, row["last_seen"], row["received"], row["sent"],
                                row["received_count"], row["sent_count"]))
                    created += 1
            db.execute("update contact_import_batches set new_count=?, existing_count=? where id=?",
                       (created, len(entries) - created, digest))
        return {"batch_id": digest, "new": created, "existing": len(entries) - created,
                "invalid": stats["invalid"], "duplicates": stats["duplicates"],
                "already_imported": False, "undone": False}
    if action == "contactsImportUndo":
        batch_id = data.get("batch_id")
        if not isinstance(batch_id, str) or not re.fullmatch(r"[0-9a-f]{64}", batch_id):
            raise ValueError("CONTACT_IMPORT_BATCH")
        batch = db.execute("select undone_at from contact_import_batches where id=?", (batch_id,)).fetchone()
        if not batch:
            raise FileNotFoundError()
        if batch[0] is not None:
            return {"undone": True, "removed": 0, "kept": 0}
        removed = kept = 0
        with db:
            items = db.execute("select email,first_seen,last_seen,received,sent,received_count,sent_count "
                               "from contact_import_items where batch_id=?",
                               (batch_id,)).fetchall()
            for email, first_seen, last_seen, received, sent, received_count, sent_count in items:
                deleted = db.execute("delete from address_book where email=? and status='new' and category='general' "
                    "and relationship='unknown' and source='history_import' and import_batch_id=? "
                    "and first_seen=? and last_seen is ? and received is ? and sent is ? "
                    "and received_count is ? and sent_count is ?",
                    (email, batch_id, first_seen, last_seen, received, sent, received_count, sent_count)).rowcount
                if deleted:
                    removed += 1
                else:
                    kept += 1
            db.execute("update contact_import_batches set undone_at=? where id=?",
                       (int(datetime.now(timezone.utc).timestamp() * 1000), batch_id))
        return {"undone": True, "removed": removed, "kept": kept}
    if action == "contactsCreate":
        raw = data.get("email")
        address = contact_address(raw) if isinstance(raw, str) else None
        if not address:
            raise ValueError()
        # Insert once; don't overwrite archived status, category, or provenance.
        with db:
            created = db.execute(
                "insert into address_book(email, first_seen, source) "
                "select ?, ?, 'manual' where not exists(select 1 from address_book where lower(email)=?) "
                "on conflict(email) do nothing", (address, int(datetime.now().timestamp() * 1000), address)
            ).rowcount
        return {"created": bool(created)}
    if action == "contactsUpdate":
        address, state, category = data["email"], data["status"], data["category"]
        relationship = data.get("relationship", "unknown")
        if (contact_address(address) != address or state not in CONTACT_STATES or category not in CONTACT_CLASSES
                or relationship not in CONTACT_RELATIONS):
            raise ValueError()
        with db:
            updated = db.execute("update address_book set status=?, category=?, relationship=? where email=?",
                                 (state, category, relationship, address)).rowcount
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
        query = ("select email, status, category, first_seen, received, sent, relationship, source, "
                 "last_seen, received_count, sent_count "
                 "from address_book where " + where +
                 " order by max(coalesce(received, 0), coalesce(sent, 0)) desc, email limit ? offset ?")
        rows = db.execute(query, [*args, CONTACT_PAGE + 1, offset]).fetchall()
        keys = ("email", "status", "category", "first_seen", "received", "sent", "relationship", "source",
                "last_seen", "received_count", "sent_count")
        return {"data": [dict(zip(keys, row)) for row in rows[:CONTACT_PAGE]], "has_more": len(rows) > CONTACT_PAGE}
    raise ValueError()


def safe_attachment_name(value):
    # Sender-controlled MIME names never become paths, URLs, headers or markup.
    if not isinstance(value, str) or len(value) > 512:
        raise AttachmentError()
    name = value.replace("\\", "/").split("/")[-1]
    stem, extension = os.path.splitext(name)
    extension = extension.lower()
    if extension not in ATTACHMENT_TYPES:
        raise AttachmentError()
    stem = re.sub(r"[^A-Za-z0-9_-]+", "_", stem).strip("_-")[:72]
    if not stem or re.fullmatch(r"(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])", stem, re.I):
        stem = "attachment"
    return stem + extension, ATTACHMENT_TYPES[extension]


def allowed_attachment(raw, mime):
    if not isinstance(raw, bytes) or not 0 < len(raw) <= ATTACHMENT_BYTES:
        return False
    if mime == "application/pdf":
        # Reject obvious active PDF elements. This is not malware analysis;
        # recipients must still treat every external document as untrusted.
        normalized = re.sub(rb"#([0-9a-fA-F]{2})", lambda m: bytes.fromhex(m[1].decode()), raw)
        return (re.match(rb"%PDF-(1\.[0-7]|2\.0)[\r\n]", raw) is not None
                and raw.rstrip().endswith(b"%%EOF")
                and re.search(rb"/(?:JS|JavaScript|Launch|EmbeddedFiles?|RichMedia|OpenAction|AA|AcroForm)\b",
                              normalized) is None)
    if mime == "image/png":
        return raw.startswith(b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR") and raw.endswith(
            b"\x00\x00\x00\x00IEND\xaeB`\x82")
    if mime == "image/jpeg":
        return raw.startswith(b"\xff\xd8\xff") and raw.endswith(b"\xff\xd9")
    if mime == "text/plain":
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeError:
            return False
        return (bool(text.strip()) and not re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", text)
                and not re.search(r"^\s*(?:<!doctype|<\?xml|#!)|<\s*/?\s*(?:html|script|iframe|svg)\b",
                                  text, re.I))
    return False


def upload_attachments(value):
    if type(value) is not list:
        raise AttachmentError()
    if len(value) > ATTACHMENT_COUNT:
        raise AttachmentError("ATTACHMENT_COUNT", 413)
    result, size = [], 0
    for item in value:
        if type(item) is not dict or set(item) != {"name", "base64"}:
            raise AttachmentError()
        name, mime = safe_attachment_name(item["name"])
        encoded = item["base64"]
        if not isinstance(encoded, str):
            raise AttachmentError()
        if len(encoded) > ((ATTACHMENT_BYTES + 2) // 3 * 4):
            raise AttachmentError("ATTACHMENT_FILE_SIZE", 413)
        try:
            raw = base64.b64decode(encoded, validate=True)
        except (ValueError, binascii.Error):
            raise AttachmentError() from None
        if base64.b64encode(raw).decode() != encoded or not allowed_attachment(raw, mime):
            raise AttachmentError()
        size += len(raw)
        if size > ATTACHMENT_TOTAL:
            raise AttachmentError("ATTACHMENT_TOTAL_SIZE", 413)
        result.append((name, mime, raw))
    return result


def received_attachments(msg):
    # Do not traverse attached e-mails or follow URLs or inline content.
    items, used, limited, visited = [], 0, False, 0
    queue = [msg]
    while queue:
        visited += 1
        if visited > MIME_PARTS_LIMIT:
            limited = True
            break
        part = queue.pop(0)
        disposition = part.get_content_disposition()
        filename = part.get_filename()
        if disposition == "attachment" or (disposition is None and filename):
            try:
                if len(items) >= ATTACHMENT_COUNT or used >= ATTACHMENT_TOTAL:
                    raise AttachmentError()
                name, mime = safe_attachment_name(filename)
                plain = part.get_payload(decode=False)
                transfer_encoding = str(part.get("Content-Transfer-Encoding", "")).strip().lower()
                part_limit = (QUOTED_PRINTABLE_PART_BYTES if transfer_encoding == "quoted-printable"
                              else ATTACHMENT_BYTES * 2)
                if not isinstance(plain, str) or len(plain) > part_limit:
                    raise AttachmentError()
                raw = part.get_payload(decode=True)
                if not allowed_attachment(raw, mime) or used + len(raw) > ATTACHMENT_TOTAL:
                    raise AttachmentError()
                # Reject broken base64 MIME attachment framing.
                if part.defects:
                    raise AttachmentError()
                items.append((name, mime, raw))
                used += len(raw)
            except (ValueError, TypeError, IndexError, UnicodeError, LookupError, errors.MessageError):
                limited = True
        elif part.get_content_maintype() == "multipart" and part.is_multipart():
            children = part.get_payload()
            if len(children) > MIME_PARTS_LIMIT:
                limited = True
            queue = children[:MIME_PARTS_LIMIT] + queue
    return items, limited


def attachment_metadata(items):
    # Fingerprints stay inside the authenticated Mailbox context. The listing
    # never contains attachment bytes; a later download is bound to the
    # exact bytes the operator chose, not just a mutable ordinal.
    return [{"index": i, "name": name, "mime": mime, "size": len(raw),
             "sha256": hashlib.sha256(raw).hexdigest()}
            for i, (name, mime, raw) in enumerate(items)]


def stored_attachments(db, record_id):
    # Revalidate the bounded archive on reading. A damaged or legacy row
    # must not yield an executable or differently named file.
    rows = db.execute(
        "select ordinal,name,mime,case when length(content) between 1 and ? "
        "then content else null end from sent_attachments where id=? "
        "order by ordinal limit ?", (ATTACHMENT_BYTES, record_id, ATTACHMENT_COUNT + 1)).fetchall()
    if len(rows) > ATTACHMENT_COUNT:
        raise AttachmentError()
    items = []
    used = 0
    for expected, (ordinal, name, mime, raw) in enumerate(rows):
        if ordinal != expected or safe_attachment_name(name) != (name, mime) or not allowed_attachment(raw, mime):
            raise AttachmentError()
        used += len(raw)
        if used > ATTACHMENT_TOTAL:
            raise AttachmentError()
        items.append((name, mime, raw))
    return items


def attachment_payload(items, index):
    if type(index) is not int or not 0 <= index < len(items):
        raise FileNotFoundError()
    name, mime, raw = items[index]
    return {"index": index, "name": name, "mime": mime, "size": len(raw),
            "base64": base64.b64encode(raw).decode()}


def read_mime_file(path, limit):
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as stream:
        if not stat.S_ISREG(os.fstat(stream.fileno()).st_mode):
            raise FileNotFoundError()
        raw = stream.read(limit + 1)
    return raw[:limit], len(raw) > limit


def payload_digest(account, dest, subject, body, thread, attachments):
    description = [account, dest, subject, body, thread,
                   [(name, mime, hashlib.sha256(raw).hexdigest()) for name, mime, raw in attachments]]
    return hashlib.sha256(json.dumps(description, separators=(",", ":")).encode()).hexdigest()


def contents(raw, full, truncated=False):
    msg = BytesParser(policy=policy.default).parsebytes(raw, headersonly=not full)
    row = {"from": str(msg.get("From", "")), "to": addresses(msg, "To"),
           "subject": str(msg.get("Subject", "")), "reply_to": addresses(msg, "Reply-To"),
           "message_id": str(msg.get("Message-ID", ""))}
    if full:
        attachments, omitted = ([], True) if truncated else received_attachments(msg)
        row.update({"attachments": attachment_metadata(attachments), "attachments_limited": omitted})
        part = msg.get_body(preferencelist=("plain", "html"))
        if part and part.get_content_maintype() == "text" and not part.get_filename():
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


def smtp_attachment_limit(relay, message):
    # SIZE is a property of the local relay, not a claim about the recipient's
    # quota. Check the MIME wire size including encoding and the body.
    relay.ehlo_or_helo_if_needed()
    features = relay.esmtp_features
    announced = features.get("size", "") if isinstance(features, dict) else ""
    if isinstance(announced, str) and re.fullmatch(r"\s*[0-9]{1,12}\s*", announced):
        limit = int(announced)
        if limit > 0 and len(message.as_bytes(policy=policy.SMTP)) > limit:
            raise AttachmentError("ATTACHMENT_SMTP_SIZE", 413)


def submit(db, account, data):
    key = str(uuid.UUID(data["nonce"]))
    dest, subject, body = data["to"], data["subject"], data["body"]
    if not re.fullmatch(r"[^<>\s,;@]+@[^<>\s,;@]+", dest) or parseaddr(dest)[1] != dest:
        raise ValueError()
    attachments = upload_attachments(data.get("attachments", []))
    thread = data.get("messageId")
    digest = payload_digest(account, dest, subject, body, thread, attachments)
    prior = db.execute("select account,dest,subject,body,status,stamp from sent where id=?", (key,)).fetchone()
    if prior:
        saved = db.execute("select digest from sent_payloads where id=?", (key,)).fetchone()
        matches = saved[0] == digest if saved else not attachments
        if matches and prior[:4] == (account, dest, subject, body) and prior[4] != "unknown":
            remember_recipient(db, account, dest, prior[5])
            return {"id": key}
        raise ValueError()
    msg = EmailMessage(policy=policy.SMTP)
    msg["From"], msg["To"], msg["Subject"] = formataddr(("SEMEL Savunma", account + DOMAIN)), dest, subject
    msg["Date"], msg["Message-ID"] = formatdate(usegmt=True), "<" + key + DOMAIN + ">"
    if thread:
        msg["In-Reply-To"] = msg["References"] = thread
    msg.set_content(body, cte="quoted-printable")
    for name, mime, raw in attachments:
        main, sub = mime.split("/", 1)
        msg.add_attachment(raw, maintype=main, subtype=sub, filename=name)
    stamp = datetime.now(timezone.utc).isoformat()
    with Relay(timeout=15, local_hostname="mail.semelsavunma.com.tr") as relay:
        code, _ = relay.connect("localhost")
        if code != 220:
            raise ConnectionError()
        if attachments:
            smtp_attachment_limit(relay, msg)
        with db:
            db.execute("insert into sent values (?,?,?,?,?,?,?,?)",
                       (key, account, stamp, dest, subject, body, "", "unknown"))
            db.execute("insert into sent_payloads values (?,?)", (key, digest))
            db.executemany("insert into sent_attachments values (?,?,?,?,?)",
                           [(key, i, name, mime, raw) for i, (name, mime, raw) in enumerate(attachments)])
        try:
            relay.send_message(msg, from_addr=account + DOMAIN, to_addrs=[dest])
        except (smtplib.SMTPResponseException, smtplib.SMTPRecipientsRefused) as error:
            db.execute("delete from sent where id=?", (key,))
            db.commit()
            if attachments and getattr(error, "smtp_code", None) == 552:
                # Do not echo SMTP text or guess a downstream mailbox quota.
                raise AttachmentError("ATTACHMENT_SMTP_REJECTED", 422) from None
            raise
        db.execute("update sent set queue=?,status='queued' where id=?", (relay.queue, key))
        db.commit()
        remember_recipient(db, account, dest, stamp)
    return {"id": key}


def communication_probe():
    """No-read VDS checks: local folder access and SMTP greeting/EHLO only."""
    local = all(path.is_dir() and not path.is_symlink() and os.access(path, os.R_OK | os.X_OK)
                for path in (MAIL / account / folder for account in ACCOUNTS for folder in ("", "new", "cur")))
    smtp = False
    try:
        with Relay(timeout=2, local_hostname="mail.semelsavunma.com.tr") as relay:
            code, _ = relay.connect("localhost")
            if code == 220:
                code, _ = relay.ehlo()
                smtp = code == 250
    except (OSError, smtplib.SMTPException):
        pass
    return {"maildir": local, "smtp": smtp}


def handle(db, data):
    if data.get("action") == "communicationProbe":
        return communication_probe()
    if data.get("action") == "inboxNotices":
        return inbox_notices(db)
    if data.get("action") in ("contactsList", "contactsUpdate", "contactsExport", "contactsCreate",
                                "contactsImportPreview", "contactsImport", "contactsImportUndo"):
        return contact_action(db, data)
    account = data["account"]
    if account not in ACCOUNTS:
        raise ValueError()
    if data["action"] == "attachmentCapability":
        return {"version": 1, "fileBytes": ATTACHMENT_BYTES, "totalBytes": ATTACHMENT_TOTAL}
    if data["action"] == "send":
        return submit(db, account, data)
    action, folder = data["action"], data["folder"]
    if action not in ("list", "read", "downloadAttachment") or folder not in ("inbox", "sent"):
        raise ValueError()
    items = rows(db, account, folder)
    if action == "downloadAttachment":
        record = next((row for row in items if row["id"] == data["id"]), None)
        if not record or record.get("logOnly"):
            raise FileNotFoundError()
        path = record.get("_file")
        if path:
            raw, truncated = read_mime_file(path, MAIL_READ_BYTES)
            if truncated:
                raise FileNotFoundError()
            attachments, _ = received_attachments(BytesParser(policy=policy.default).parsebytes(raw))
        else:
            attachments = stored_attachments(db, record["id"])
        return attachment_payload(attachments, data["index"])
    if action == "read":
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
                raw, truncated = read_mime_file(path, MAIL_READ_BYTES if full else 65536)
                row.update(contents(raw, full, truncated))
            except (ValueError, IndexError, UnicodeError, LookupError, RecursionError):
                row.update({"from": "", "subject": "[MIME]", "to": []})
        elif full and not row.get("logOnly"):
            row["text"], = db.execute("select body from sent where id=?", (row["id"],)).fetchone()
            row["message_id"] = "<" + row["id"] + DOMAIN + ">"
            try:
                row["attachments"] = attachment_metadata(stored_attachments(db, row["id"]))
            except AttachmentError:
                row["attachments"] = []
                row["attachments_limited"] = True
    if data["action"] == "read":
        return page[0]
    return {"data": page, "has_more": len(items) > start + 25}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_HEAD(self):
        # Private Unix socket: check folders/SQLite only. Never open mail or
        # verify readiness by sending a message.
        if self.path == "/contacts-health":
            try:
                self.send_response(204 if address_book_ready(self.server.db) else 503)
            except sqlite3.Error:
                self.send_response(503)
        elif self.path != "/health":
            self.send_response(404)
        else:
            try:
                paths = [MAIL / account / folder for account in ACCOUNTS for folder in ("", "new", "cur")]
                ready = all(path.is_dir() and not path.is_symlink()
                            and os.access(path, os.R_OK | os.X_OK) for path in paths)
                state = self.server.db.execute("select 1 from sqlite_master where name='sent' and type='table'").fetchone()
                self.send_response(204 if ready and state and address_book_ready(self.server.db) else 503)
            except (OSError, sqlite3.Error):
                self.send_response(503)
        self.end_headers()

    def json_response(self, status, result):
        payload = json.dumps(result, ensure_ascii=False).encode("utf-8", errors="replace")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        try:
            n = int(self.headers["Content-Length"])
            if not 0 < n <= REQUEST_BYTES:
                raise AttachmentError("ATTACHMENT_GATEWAY_LIMIT", 413)
            data = json.loads(self.rfile.read(n))
            if data.get("action") != "send" and n > OTHER_REQUEST_BYTES:
                raise AttachmentError("ATTACHMENT_GATEWAY_LIMIT", 413)
            result = handle(self.server.db, data)
        except AttachmentError as error:
            # A pre-read size refusal must not touch SQLite at all.
            if error.reason != "ATTACHMENT_GATEWAY_LIMIT":
                self.server.db.rollback()
            self.json_response(error.status, {"reason": error.reason})
            return
        except FileNotFoundError:
            self.server.db.rollback()
            self.send_error(404)
            return
        except Exception:
            self.server.db.rollback()
            self.send_error(502)
            return
        self.json_response(200, result)


# Keep the Maildir parser and scanner importable on Windows for offline tests.
# Never fall back to a TCP listener when Unix sockets are unavailable.
class MailServer(getattr(socketserver, "UnixStreamServer", object)):
    def __init__(self, *args):
        if not hasattr(socketserver, "UnixStreamServer"):
            raise RuntimeError("The Semel mail bridge requires Unix sockets")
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
    db.execute("pragma foreign_keys=on")
    db.execute("create table if not exists sent (id text primary key, account text, stamp text, "
               "dest text, subject text, body text, queue text, status text)")
    with db:
        db.execute("create table if not exists sent_payloads (id text primary key references sent(id) on delete cascade, "
                   "digest text not null)")
        db.execute("create table if not exists sent_attachments (id text references sent(id) on delete cascade, "
                   "ordinal integer not null, name text not null, mime text not null, content blob not null, "
                   "primary key(id, ordinal))")
        db.execute("create table if not exists address_book (email text primary key, "
                   "status text not null default 'new', category text not null default 'general', "
                   "first_seen integer not null, received integer, sent integer, "
                   "relationship text not null default 'unknown', source text not null default 'mail_observed', "
                   "import_batch_id text, last_seen integer, received_count integer, sent_count integer)")
        columns = {row[1] for row in db.execute("pragma table_info(address_book)")}
        for column, definition in (("relationship", "text not null default 'unknown'"),
                                   ("source", "text not null default 'mail_observed'"),
                                   ("import_batch_id", "text"), ("last_seen", "integer"),
                                   ("received_count", "integer"), ("sent_count", "integer")):
            if column not in columns:
                db.execute(f"alter table address_book add column {column} {definition}")
        db.execute("create table if not exists contact_import_batches ("
                   "id text primary key, source_name text not null, actor text not null, created_at integer not null, "
                   "new_count integer not null, existing_count integer not null, invalid_count integer not null, "
                   "duplicate_count integer not null, undone_at integer)")
        db.execute("create table if not exists contact_import_items ("
                   "batch_id text not null references contact_import_batches(id) on delete cascade, "
                   "email text not null, first_seen integer not null, last_seen integer, received integer, sent integer, "
                   "received_count integer, sent_count integer, "
                   "primary key(batch_id,email))")
        db.execute("create table if not exists address_book_sync (account text primary key, "
                   "started integer not null, checkpoint integer not null)")
        db.execute("create table if not exists mailbox_notice_state "
                   "(account text primary key, started integer not null, received integer not null)")
        db.execute("create table if not exists mailbox_notice_seen "
                   "(account text not null, delivery text not null, modified integer not null, "
                   "primary key (account, delivery))")
        db.execute("create index if not exists mailbox_notice_seen_modified "
                   "on mailbox_notice_seen(account, modified)")
        now = time.time_ns()
        db.executemany("insert or ignore into mailbox_notice_state values (?,?,0)",
                       [(account, now) for account in ACCOUNTS])
        db.executemany("insert or ignore into address_book_sync values (?,?,?)",
                       [(account, now, now) for account in ACCOUNTS])
    return db


if __name__ == "__main__":
    if os.name != "posix" or not hasattr(socketserver, "UnixStreamServer"):
        raise SystemExit("The Semel mail bridge requires POSIX and Unix sockets")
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
