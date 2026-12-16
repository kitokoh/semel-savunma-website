from contacts import prepare,FIELDS
from openpyxl import Workbook
import pytest

def test_import(tmp_path):
    csv=tmp_path/"list.csv"
    csv.write_text(",".join(FIELDS)+"\nExample,a@example.org,uk,form,yes\nOther,b@example.org,en,form,no\n")
    batch=prepare(csv)
    assert [x["status"] for x in batch]==["review"]
    book=Workbook()
    book.active.append(FIELDS)
    book.active.append(["Example","a@example.org","uk","form","yes"])
    book.save(tmp_path/"list.xlsx")
    assert prepare(tmp_path/"list.xlsx")==batch

@pytest.mark.parametrize("row",["=formula,a@example.org,uk,form,yes","X,a@example.org,zz,form,yes","X,a@example.org,en,form,yes\nY,A@example.org,en,form,no"])
def test_reject(tmp_path,row):
    path=tmp_path/"list.csv"
    path.write_text(",".join(FIELDS)+"\n"+row)
    with pytest.raises(ValueError):
        prepare(path)
