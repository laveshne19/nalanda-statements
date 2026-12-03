"""cash_khata.py - build the Cash Khata block for the Nalanda statements app from Zoho Books.

Drop-in for the statements generator (the one that already syncs Zoho + Tally and writes data.enc).
It computes, for every customer whose Ledger Group is "Cash Account", the running cash ledger:

    outstanding = Opening Balance lines (Cash Ledger module, any date)
                + DCCASH- / Cash-Account invoices since START_DATE
                - customer payments of those parties since START_DATE
                - credit notes of those parties since START_DATE
                + hand-typed Cash Ledger lines (flagged "manual")

and returns exactly the JSON the app's Cash Khata tab renders (data["cash_khata"]).

Usage inside the generator:

    from tools.cash_khata import build_cash_khata
    data["cash_khata"] = build_cash_khata(zoho_get)          # admin bundle
    data["cash_khata"] = build_cash_khata(zoho_get, salesperson="Davinder")   # per-salesperson bundle

`zoho_get(path, params) -> dict` must do an authenticated GET on
https://www.zohoapis.in/books/v3<path>?organization_id=...&<params> and return the parsed JSON.
Any existing Zoho client works, e.g. lambda path, params: client.get("/books/v3"+path, params=params).

No other dependency. Python 3.8+.
"""
from __future__ import annotations

import datetime as _dt
from typing import Callable, Dict, List, Optional

START_DATE = "2026-11-25"          # first day of the khata; earlier history = Opening Balance lines
PREFIX = "DCCASH-"                 # cash invoice series
SP_BY_OWNER = {                    # Zoho user id (customer owner) -> salesperson label
    "3648771000000045039": "Atinder", "3648771000000373143": "Davinder", "3648771000000373159": "Navneet",
    "3648771000000601589": "Rohit", "3648771000000033388": "Sarabjeet", "3648771000001493001": "Yuvraj/Manni LDH",
    "3648771000000768414": "Ram yadav",
}

Fetch = Callable[[str, Dict], Dict]


def _pages(get: Fetch, path: str, key: str, params: Optional[Dict] = None) -> List[Dict]:
    out: List[Dict] = []
    page = 1
    while page <= 50:
        j = get(path, {**(params or {}), "page": page, "per_page": 200})
        out.extend(j.get(key) or [])
        if not (j.get("page_context") or {}).get("has_more_page"):
            break
        page += 1
    return out


def _days(a: str, b: str) -> int:
    return (_dt.date.fromisoformat(b) - _dt.date.fromisoformat(a)).days


def is_cash_invoice(inv: Dict) -> bool:
    return str(inv.get("invoice_number") or "").upper().startswith(PREFIX) or (inv.get("cf_ledger_group") or "") == "Cash Account"


def pull(get: Fetch) -> Dict:
    """Read everything the khata needs from Zoho."""
    contacts = _pages(get, "/contacts", "contacts", {"contact_type": "customer", "cf_ledger_group": "Cash Account"})
    if not contacts:   # some editions ignore the custom-field filter
        contacts = [c for c in _pages(get, "/contacts", "contacts", {"contact_type": "customer"}) if c.get("cf_ledger_group") == "Cash Account"]
    cash_ids = {c["contact_id"] for c in contacts}
    invoices = _pages(get, "/invoices", "invoices", {"date_start": START_DATE, "sort_column": "date"})
    payments = []
    for p in _pages(get, "/customerpayments", "customerpayments", {"date_start": START_DATE}):
        if p.get("customer_id") in cash_ids or (p.get("cf_ledger_group") or "") == "Cash Account":
            try:
                payments.append({**p, **get(f"/customerpayments/{p['payment_id']}", {}).get("payment", {})})
            except Exception:
                payments.append(p)
    creditnotes = _pages(get, "/creditnotes", "creditnotes", {"date_start": START_DATE})
    ledger_lines = _pages(get, "/cm_cash_ledger", "module_records", {})
    return {"contacts": contacts, "invoices": invoices, "payments": payments, "creditnotes": creditnotes, "ledger_lines": ledger_lines}


def build(data: Dict, today: Optional[str] = None) -> Dict:
    """Pure function: Zoho data -> cash_khata block. Mirrors cash-khata/ledger.js."""
    today = today or _dt.date.today().isoformat()
    parties: Dict[str, Dict] = {}

    def party(cid: str, name: str = "", owner: str = "") -> Dict:
        p = parties.setdefault(cid, {"customer_id": cid, "name": name or cid, "salesperson": SP_BY_OWNER.get(owner or "", ""), "lines": [], "opening": 0.0})
        if name and p["name"] == cid:
            p["name"] = name
        if not p["salesperson"] and owner:
            p["salesperson"] = SP_BY_OWNER.get(owner, "")
        return p

    for c in data["contacts"]:
        party(c["contact_id"], c.get("contact_name", ""), str(c.get("owner_id") or ""))
    cash_ids = {c["contact_id"] for c in data["contacts"]}
    cash_inv_ids = set()

    for l in data["ledger_lines"]:
        cid = str(l.get("cf_customer") or "")
        if not cid:
            continue
        typ = l.get("cf_type") or ""
        src = str(l.get("cf_source_id") or "")
        d = float(l.get("cf_debit") or 0); c = float(l.get("cf_credit") or 0)
        if typ == "Opening Balance":
            p = party(cid, l.get("cf_customer_formatted", ""))
            p["opening"] += d - c
            p["lines"].append({"date": l.get("cf_date"), "type": "Opening Balance", "ref": l.get("cf_reference") or "Opening", "debit": d, "credit": c,
                               "note": l.get("cf_notes") or "", "source": "ledger:" + str(l.get("cf_entry_no") or l.get("module_record_id")), "salesperson": l.get("cf_salesperson") or ""})
            continue
        if (l.get("cf_date") or "") < START_DATE:
            continue
        if src == "" or src.startswith("manual-"):
            p = party(cid, l.get("cf_customer_formatted", ""))
            as_receipt = typ == "Receipt" or (typ in ("Cash Sale", "") and c > 0 and d == 0)
            p["lines"].append({"date": l.get("cf_date"), "type": "Receipt (manual, no Zoho payment)" if as_receipt else (typ or "Cash Sale") + " (manual, no invoice)",
                               "ref": l.get("cf_reference") or l.get("record_name") or "", "debit": 0 if as_receipt else (d or c), "credit": (c or d) if as_receipt else 0,
                               "note": l.get("cf_notes") or "", "source": "ledger:" + str(l.get("cf_entry_no") or l.get("module_record_id")), "salesperson": l.get("cf_salesperson") or "", "manual": True})

    for inv in data["invoices"]:
        if not is_cash_invoice(inv) or inv.get("status") in ("draft", "void"):
            continue
        cash_inv_ids.add(inv["invoice_id"])
        p = party(inv["customer_id"], inv.get("customer_name", ""))
        p["lines"].append({"date": inv["date"], "type": "Cash Sale", "ref": inv["invoice_number"], "debit": float(inv["total"]), "credit": 0,
                           "balance_due": float(inv.get("balance") or 0), "status": inv.get("status"), "source": "invoice:" + inv["invoice_id"],
                           "salesperson": inv.get("salesperson_name") or p["salesperson"], "note": ""})
    for pay in data["payments"]:
        to_cash = any(i.get("invoice_id") in cash_inv_ids for i in (pay.get("invoices") or []))
        if not to_cash and (pay.get("cf_ledger_group") or "") != "Cash Account" and pay.get("customer_id") not in cash_ids:
            continue
        p = party(pay["customer_id"], pay.get("customer_name", ""))
        mode = (pay.get("payment_mode") or "").lower()
        p["lines"].append({"date": pay["date"], "type": "Receipt", "ref": pay.get("payment_number"), "debit": 0, "credit": float(pay["amount"]),
                           "mode": "UPI" if mode == "upi" else "Cash" if mode == "cash" else (pay.get("payment_mode") or ""),
                           "note": pay.get("reference_number") or pay.get("description") or "", "source": "payment:" + pay["payment_id"], "salesperson": p["salesperson"]})
    for cn in data["creditnotes"]:
        if cn.get("status") in ("draft", "void") or cn.get("customer_id") not in cash_ids:
            continue
        p = party(cn["customer_id"], cn.get("customer_name", ""))
        p["lines"].append({"date": cn["date"], "type": "Credit Note", "ref": cn.get("creditnote_number"), "debit": 0, "credit": float(cn["total"]),
                           "note": cn.get("reference_number") or "", "source": "creditnote:" + cn["creditnote_id"], "salesperson": p["salesperson"]})

    rows = []
    for p in parties.values():
        real = [l for l in p["lines"] if l["type"] == "Receipt"]
        p["lines"] = [l for l in p["lines"] if not (l.get("manual") and l["credit"] > 0 and any(r["credit"] == l["credit"] and r["date"] == l["date"] for r in real))]
        p["lines"].sort(key=lambda l: (l["date"] or "", 0 if l["type"] == "Opening Balance" else 1))
        bal = sales = recd = 0.0; last_sale = last_pay = ""
        for l in p["lines"]:
            bal += l["debit"] - l["credit"]; l["balance"] = round(bal, 2)
            if l["type"] == "Cash Sale":
                sales += l["debit"]; last_sale = max(last_sale, l["date"] or "")
            if l["type"].startswith("Receipt"):
                recd += l["credit"]; last_pay = max(last_pay, l["date"] or "")
        open_inv = [l for l in p["lines"] if l["type"] == "Cash Sale" and (l.get("balance_due") or 0) > 0]
        oldest_inv = min((l["date"] for l in open_inv), default="")
        oldest = _days(oldest_inv, today) if oldest_inv else (_days(START_DATE, today) if p["opening"] > 0 and bal > 0 else 0)
        p.update(outstanding=round(bal, 2), total_sales=sales, total_received=recd, last_sale=last_sale, last_payment=last_pay,
                 days_since_last_sale=_days(last_sale, today) if last_sale else None, open_invoices=len(open_inv), oldest_due_days=oldest,
                 bucket="Clear" if bal <= 0 else "0-7" if oldest <= 7 else "8-30" if oldest <= 30 else "31-60" if oldest <= 60 else "60+")
        if not p["salesperson"]:
            p["salesperson"] = next((l["salesperson"] for l in p["lines"] if l.get("salesperson")), "")
        rows.append(p)
    rows.sort(key=lambda r: -r["outstanding"])
    totals = {"parties": len(rows), "with_balance": sum(1 for r in rows if r["outstanding"] > 0),
              "outstanding": sum(max(r["outstanding"], 0) for r in rows), "advances": sum(min(r["outstanding"], 0) for r in rows),
              "sales_since_start": sum(r["total_sales"] for r in rows), "received_since_start": sum(r["total_received"] for r in rows),
              "manual_lines": sum(1 for r in rows for l in r["lines"] if l.get("manual"))}
    by_sp: Dict[str, float] = {}
    for r in rows:
        k = r["salesperson"] or "Unassigned"; by_sp[k] = by_sp.get(k, 0) + max(r["outstanding"], 0)
    return {"generated_at": _dt.datetime.now().astimezone().isoformat(timespec="seconds"), "start_date": START_DATE, "today": today,
            "totals": totals, "by_salesperson": by_sp, "parties": rows}


def for_salesperson(khata: Dict, name: str) -> Dict:
    """Narrow an admin khata to one salesperson's parties (for a salesperson bundle)."""
    parts = [p for p in khata["parties"] if (p.get("salesperson") or "Unassigned") == name]
    k = {**khata, "parties": parts, "by_salesperson": {}}
    k["totals"] = {**khata["totals"], "parties": len(parts), "with_balance": sum(1 for p in parts if p["outstanding"] > 0),
                   "outstanding": sum(max(p["outstanding"], 0) for p in parts), "advances": sum(min(p["outstanding"], 0) for p in parts),
                   "sales_since_start": sum(p["total_sales"] for p in parts), "received_since_start": sum(p["total_received"] for p in parts),
                   "manual_lines": sum(1 for p in parts for l in p["lines"] if l.get("manual"))}
    return k


def build_cash_khata(get: Fetch, salesperson: Optional[str] = None, today: Optional[str] = None) -> Dict:
    """One call: pull from Zoho and build. Pass salesperson=... for a salesperson bundle."""
    k = build(pull(get), today)
    return for_salesperson(k, salesperson) if salesperson else k


if __name__ == "__main__":   # self-test with the demo fixture from the cash-khata app
    import json, sys
    d = json.load(open(sys.argv[1]))
    d["ledger_lines"] = d.pop("ledgerLines")
    k = build(d, d.get("today"))
    print(json.dumps(k["totals"]), [(p["name"], p["outstanding"]) for p in k["parties"]])
