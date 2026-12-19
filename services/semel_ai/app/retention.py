"""Partial data minimization; never removes message IDs, metrics, or suppression addresses."""
from .core import *

def redact_old(workspace,days,apply=False):
    if type(days)!=int or not 30<=days<=3650:raise ValueError("Durée admissible : 30 à 3650 jours.")
    cutoff=stamp(now()-timedelta(days=days))
    rules=[
        ("reply_excerpts","replies","excerpt!='' AND received<?","excerpt=''"),
        ("reply_notes","replies","review_note!='' AND reviewed_at<?","review_note=''"),
        ("prospect_excerpts","prospects","excerpt!='' AND last_seen<?","excerpt=''"),
        ("feedback_notes","feedback","note!='' AND created<?","note=''"),
    ]
    with tx(immediate=apply) as conn:
        if not conn.execute("SELECT 1 FROM workspaces WHERE id=?",(workspace,)).fetchone():raise ValueError("Espace introuvable.")
        result={}
        for name,table,condition,update in rules:
            result[name]=conn.execute(f"SELECT count(*) FROM {table} WHERE workspace_id=? AND {condition}",(workspace,cutoff)).fetchone()[0]
            if apply:conn.execute(f"UPDATE {table} SET {update} WHERE workspace_id=? AND {condition}",(workspace,cutoff))
        if apply:audit(conn,workspace,"cli","retention_redaction",f"{days} jours: {sum(result.values())} champs")
    return result
