"""Rebuild and independently audit the synthetic event pipeline locally."""
from collections import Counter, defaultdict
from pathlib import Path
from datetime import timedelta
import csv
import io
import os
import tempfile
import zipfile

import duckdb

if not __debug__:
    raise SystemExit("Run without -O so data assertions are enabled.")
os.chdir(Path(__file__).resolve().parent)
db = duckdb.connect()
db.execute(Path("model.sql").read_text())


def rows(query):
    return db.execute(query).fetchall()


source, target, receipts = (defaultdict(dict) for _ in range(3))
for run, key, amount, occurred in rows("select RunID, EventID, cents, occurred from fact_source"):
    assert key not in source[run] and None not in (key, amount, occurred)
    source[run][key] = amount, occurred
for run, key, amount in rows("select * from fact_target"):
    assert key not in target[run] and None not in (key, amount)
    target[run][key] = amount
seen = set()
for run, key, rid, arrival, amount in rows("select * from fact_receipt"):
    assert rid not in seen and key in source[run]
    seen.add(rid)
    receipts[run].setdefault(key, []).append((arrival, rid, amount))
assert len(seen) == 18344 and sum(map(len, source.values())) == 18276
print("PASS  Unique event and receipt keys, 18,276 source events and 18,344 receipts")

expected = {}
checks, details = Counter(), {}
run_ids = set()
for run, feed, day, cutoff, published in rows(
    "select RunID, Feed, RunDate, cutoff, published from fact_run"
):
    assert run not in run_ids and day.day == int(run[1:]) and feed.startswith(run[0])
    run_ids.add(run)
    assert source[run].keys() == receipts[run].keys()
    sla = dict(Orders=45, Slots=60, Webhooks=45, Invoices=30)[feed]
    minutes = int((published - cutoff).total_seconds() / 60)
    over = minutes - sla

    def fail(rule, record, evidence):
        assert (run, rule, record) not in details
        details[run, rule, record] = evidence
        checks[run, rule] += 1

    if over > 0:
        fail("Freshness", run, f"{minutes} min > {sla}")
    for event, (amount, ts) in source[run].items():
        first, *rest = sorted(receipts[run][event])
        for _, rid, _ in rest:
            fail("Duplicate", rid, "Duplicate receipt")
        if first[0] - ts > timedelta(hours=2):
            fail("Late arrival", event, f"{(first[0]-ts)//timedelta(minutes=1)} min > 120")
        if first[2] is None:
            assert event not in target[run]
            fail("Blank amount", event, "Quarantined")
        actual = target[run].get(event)
        if actual is None:
            fail("Missing", event, f"{amount/100:.2f} → —")
        elif actual != amount:
            fail("Value mismatch", event, f"{amount/100:.2f} → {actual/100:.2f}")
    for event in target[run].keys() - source[run].keys():
        fail("Unexpected", event, f"— → {target[run][event]/100:.2f}")
    diff = sum(target[run].values()) - sum(v[0] for v in source[run].values())
    expected[run] = (int(over <= 0), over, sum(r == run for r, _ in checks),
                     checks[run, "Duplicate"], checks[run, "Late arrival"],
                     len(source[run]), len(target[run]),
                     sum(checks[run, k] for k in ("Missing", "Unexpected", "Value mismatch")), diff)
assert run_ids == set(source) == set(target) == set(receipts) and len(run_ids) == 112
assert len(details) == 267
assert expected["O12"][5] == expected["O12"][6] and expected["O12"][7:] == (10, 0)
assert checks["O12", "Missing"] == checks["O12", "Unexpected"] == 5
assert checks["I20", "Value mismatch"] == 1
assert expected["O12"][:2] == (1, -6) and expected["O12"][5] == 222
assert source["I20"]["I20-007"][0] == 19545 and target["I20"]["I20-007"] == 20045
assert all(source["O12"][f"O12-{i:03d}"][0] == target["O12"][f"X12-{i:03d}"] for i in range(1,6))
assert all(rule in {"Duplicate", "Freshness", "Late arrival", "Unexpected", "Value mismatch",
                    "Missing", "Blank amount"} for _, rule, _ in details)
print("PASS  Full key and amount comparison, balanced substitution, quarantines and duplicates")

result = rows("select RunID, Rule, Record, Evidence from dashboard where Kind='Detail'")
assert len(result) == len(details) and all(details[r, k, e] == v for r, k, e, v in result)
assert len({x[:3] for x in result}) == len(details)
out = rows("select RunID, Rule, Broken, Hits from dashboard where Kind='Check'")
assert len(out) == len({x[:2] for x in out}) == 784
assert all((b, h) == (int(checks[r, k] > 0), checks[r, k]) for r, k, b, h in out)
assert sum(b for _, _, b, _ in out) == 140
print("PASS  All 784 rule outcomes and 267 evidence records, including 140 failed checks")
out = rows("""select RunID, Met, OverMin, Failed, Repeats, Late, Src, Tgt, Breaks,
              round(Gap*100)::bigint from dashboard where Kind='Run'""")
assert len(out) == 112 and {r[0]: r[1:] for r in out} == expected
assert rows("""select count(*) from dashboard where DayLabel <> right(RunID,2)
    or Feed[1] <> RunID[1] or day(RunDate) not between Week[1:2]::int and Week[4:5]::int""") == [(0,)]
totals = tuple(map(sum, zip(*expected.values())))
assert totals[0] == 105 and totals[2:] == (140, 68, 170, 18276, 18268, 19, -133744)
print("PASS  All 112 load rollups, 105 on time, 68 repeats, 170 late, 19 issues, gap -$1,337.44")

# Reproduce the full presentation layer without modifying the checked-in artifacts.
with tempfile.TemporaryDirectory() as temp:
    output = Path(temp) / "analysis.csv"
    db.execute("COPY (SELECT * FROM dashboard ORDER BY ALL) TO ? (HEADER, DELIMITER ',')", [str(output)])
    assert output.read_bytes() == Path("analysis.csv").read_bytes()
print(f"PASS  DuckDB {duckdb.__version__} local rebuild matches analysis.csv byte for byte")

# The workbook packages one row per load and up to ten records to review for each.
with zipfile.ZipFile(next(Path(".").glob("*.twbx"))) as package:
    assert package.testzip() is None
    packaged = list(csv.DictReader(io.StringIO(package.read("Data/pipeline.csv").decode())))
loads = {r["RunID"]: r for r in packaged if r["Kind"] == "Run"}
assert loads.keys() == expected.keys() and len(loads) == 112
for run, (met, over, _, _, _, src, tgt, breaks, gap) in expected.items():
    r = loads[run]
    assert [int(r[k]) for k in ("Met", "OverMin", "Src", "Tgt", "Breaks")] == [met, over, src, tgt, breaks]
    assert round(float(r["Gap"]) * 100) == gap and (r["Verdict"] == "HOLD") == (breaks > 0)
shown = [r for r in packaged if r["Kind"] == "Detail" and r["Record"].strip()]
assert all(details[r["RunID"], r["Rule"], r["Record"]] == r["Evidence"] for r in shown)
print(f"PASS  Packaged Tableau data matches all 112 loads and {len(shown)} listed records")
