"""Validate local files without transmitting any contact."""
import csv
from pathlib import Path
from itertools import islice
from openpyxl import load_workbook
from contextlib import closing
import re

FIELDS = ("company","email","language","source","approved_contact")

def rows(path):
    if path.suffix.lower()==".csv":
        with path.open(encoding="utf-8-sig",newline="") as stream:
            yield from csv.reader(stream)
    elif path.suffix.lower()==".xlsx":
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
            if language not in {"fr","en","ar","tr","ru","uk"} or approved not in {"yes","no"} or email in seen or not re.fullmatch(r"[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+",email):
                raise ValueError(f"Invalid contact {line}")
            seen.add(email)
            if approved=="yes":
                result.append(dict(company=company,email=email,language=language,source=source,status="review"))
    return result
