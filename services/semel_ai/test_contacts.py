import csv
import io
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from contacts import prepare,FIELDS,to_outreach_csv
from openpyxl import Workbook

class PilotContactsTests(unittest.TestCase):
    def test_import_and_convert(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/"list.csv"
            path.write_text(",".join(FIELDS)+"\nExample,a@example.org,uk,form,yes\nOther,b@example.org,en,form,no\n")
            batch=prepare(path)
            self.assertEqual([x["status"] for x in batch],["review"])
            book=Workbook()
            book.active.append(FIELDS)
            book.active.append(["Example","a@example.org","uk","form","yes"])
            book.save(Path(tmp)/"list.xlsx")
            self.assertEqual(prepare(Path(tmp)/"list.xlsx"),batch)
            converted=list(csv.DictReader(io.StringIO(to_outreach_csv(batch))))
            self.assertEqual(converted,[dict(email="a@example.org",organization="Example",source="form",notes="Langue souhaitée : uk")])
            self.assertNotIn("verified",converted[0])
            self.assertNotIn("basis",converted[0])
    def test_reject_invalid(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/"list.csv"
            for row in ["=formula,a@example.org,uk,form,yes","X,a@example.org,zz,form,yes","X,a@example.org,en,form,yes\nY,A@example.org,en,form,no"]:
                with self.subTest(row=row):
                    path.write_text(",".join(FIELDS)+"\n"+row)
                    with self.assertRaises(ValueError): prepare(path)
    def test_review_and_import_limit(self):
        item=dict(email="a@example.org",company="Example",source="form",language="fr",status="review")
        with self.assertRaises(ValueError): to_outreach_csv([item]*101)
        with self.assertRaises(ValueError): to_outreach_csv([{**item,"status":"verified"}])
