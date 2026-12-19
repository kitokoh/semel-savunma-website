"""Validate local files without transmitting any contact."""
import csv
from pathlib import Path
from itertools import islice
from openpyxl import load_workbook
from contextlib import closing
import re
import io
from zipfile import ZipFile

FIELDS = ("company","email","language","source","approved_contact")

def rows(path):
    if path.suffix.lower()==".csv":
        with path.open(encoding="utf-8-sig",newline="") as stream:
            yield from csv.reader(stream)
    elif path.suffix.lower()==".xlsx":
        # Reject oversized, encrypted or suspiciously expanded workbook archives before parsing.
        with ZipFile(path) as archive:
            members=archive.infolist()
            if len(members)>2000 or sum(m.file_size for m in members)>30_000_000 or any(m.flag_bits & 1 for m in members):
                raise ValueError("Workbook exceeds safe limits")
        with closing(load_workbook(path,read_only=True,keep_links=False)) as book:
            yield from book.active.iter_rows(values_only=True)
    else:
        raise ValueError("CSV or XLSX required")

def prepare(path):
    path=Path(path)
    if path.stat().st_size>5_000_000:
        raise ValueError("File too large")
    seen, result=set(), []
    with closing(rows(path)) as data:
        if tuple(next(data,())) != FIELDS:
            raise ValueError("Invalid columns")
        for line,row in enumerate(islice(data,10001),2):
            values=[str(v or "").strip() for v in row]
            if line>10001 or len(values)!=5 or any(not v or len(v)>250 or v.startswith(("=","+","-","@")) or "\n" in v or "\r" in v for v in values):
                raise ValueError(f"Invalid row {line}")
            company,email,language,source,approved=values
            email=email.casefold()
            if len(company)>200 or len(email)>254 or language not in {"fr","en","ar","tr","ru","uk"} or approved not in {"yes","no"} or email in seen or not re.fullmatch(r"[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+",email):
                raise ValueError(f"Invalid contact {line}")
            seen.add(email)
            if approved=="yes":
                result.append(dict(company=company,email=email,language=language,source=source,status="review"))
    return result


def to_outreach_csv(batch):
    """Convert reviewed pilot rows to bounded standard imports; never mark a contact verified."""
    if len(batch)>100:
        raise ValueError("100 contacts maximum par import ; séparer le fichier en lots")
    stream=io.StringIO(newline="")
    writer=csv.DictWriter(stream,fieldnames=("email","organization","source","notes"))
    writer.writeheader()
    for item in batch:
        # Retain the source and language hint. The human still has to attest the basis and verify.
        if item.get("status")!="review":
            raise ValueError("Contact must remain pending review")
        writer.writerow(dict(email=item["email"],organization=item["company"],source=item["source"],notes="Langue souhaitée : "+item["language"]))
    content=stream.getvalue()
    if len(content)>150000:
        raise ValueError("Import trop volumineux")
    return content

if __name__=="__main__":
    import argparse
    parser=argparse.ArgumentParser(description="Validate CSV/XLSX offline, without sending or marking contacts verified")
    parser.add_argument("file")
    args=parser.parse_args()
    try:
        text=to_outreach_csv(prepare(args.file))
    except (ValueError,OSError) as exc:
        parser.error(str(exc))
    print(text,end="")
