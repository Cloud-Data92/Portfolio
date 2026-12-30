"""Independently calculate the Tableau inputs from the original synthetic orders."""
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path
import csv
import hashlib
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


def cents(value):
    return int(Decimal(str(value)) * 100)


ledger = {}
cohorts = {}
q4 = defaultdict(Counter)
sensitivity = 0
with open("../commerce-margin/orders.csv", newline="") as f:
    for r in csv.DictReader(f):
        order, cat, sku, channel = (r[k] for k in ("OrderID", "Category", "Product", "Channel"))
        assert order not in ledger and all(r.values())
        year, month = map(int, r["OrderDate"][:7].split("-"))
        quarter = 4*(year-2024) + (month-1)//3
        # DuckDB md5_number_lower uses the last eight bytes in little-endian order.
        digest = hashlib.md5(order.encode(), usedforsecurity=False).digest()
        buyer = 1 + int.from_bytes(digest[8:], "little") % 11501
        cohorts[buyer] = min(quarter, cohorts.get(buyer, quarter))
        gross, discount, refund, net, cost, gp = (
            cents(r[k]) for k in ("GrossSales", "Discount", "Refund", "NetSales", "Cost", "GrossProfit")
        )
        assert gross - discount - refund == net and net - cost == gp and net >= 0
        rate, base = {"Web": (290, 475), "App": (220, 395),
                      "Marketplace": (1150 if year == 2024 else 1550, 595)}[channel]
        fee = (net * rate + 5000)//10000
        shipping = base + 95*(int(r["Units"])-1) + 450*int(r["Returned"])
        cm = gp - fee - shipping
        ledger[order] = (buyer, cat, quarter, cm, fee, shipping)
        if month < 10:
            continue
        if channel == "Marketplace" and year == 2025:
            sensitivity += fee - (net * 1150 + 5000)//10000
        agg = q4[cat, sku, channel]
        agg[year] += cm
        agg[str(year)] += net
        for i, effect in enumerate([gross, -discount, -refund, -cost, -shipping, -fee]):
            agg[i] += effect if year == 2025 else -effect

facts = rows("select OrderID,Buyer,Category,(Yr-2024)*4+Qtr-1,cm,fees,shipping from enriched")
assert len(facts) == len(ledger) == 36663 and {r[0]: r[1:] for r in facts} == ledger
assert rows("select count(*) from dim_product") == [(15,)]
assert rows("select count(*) from dim_buyer") == [(len(cohorts),)]
assert sensitivity == 864618
print("PASS  36,663 unique orders, exact cents, fees, fulfillment, buyer IDs and join cardinality")

detail = rows("""select Category,Product,Channel,Sales,PriorSales,Contribution,PriorCM,Movement
                 from dashboard where Kind='Sales'""")
assert len(detail) == len(q4) == len({r[:3] for r in detail}) == 45
by_cat, mix, totals = defaultdict(Counter), defaultdict(Counter), Counter()
for cat, sku, channel, *v in detail:
    a = q4[cat, sku, channel]
    assert list(map(cents, v)) == [a["2025"], a["2024"], a[2025], a[2024], a[2025]-a[2024]]
    by_cat[cat].update(a)
    mix[cat, channel].update(a)
    totals.update(a)
assert [totals[k] for k in ("2024", "2025", 2024, 2025)] == [66816763,75703681,22880174,21983380]
channel_rows = rows("select Category,Channel,Sales,Pool,Contribution,Movement from dashboard where Kind='Mix'")
assert len(channel_rows) == len({r[:2] for r in channel_rows}) == len(mix) == 15
for cat, channel, *v in channel_rows:
    a = mix[cat, channel]
    assert list(map(cents, v)) == [a["2025"], by_cat[cat]["2025"], a[2025], a[2025]-a[2024]]
assert [sum(a[2025]-a[2024] for (_, ch), a in mix.items() if ch == name)
        for name in ("Web", "Marketplace", "App")] == [-1187959, -802751, 1093916]
assert by_cat["Lighting"][2025] - by_cat["Lighting"][2024] == -761397
assert sum(a[2025]-a[2024] for (_, k, _), a in q4.items() if k == "Arc lamp") == -682436
assert [totals[i] for i in range(6)] == [15930900,-5260547,-1783435,-7511535,-627995,-1644182]
assert round(100*(totals["2025"]/totals["2024"]-1), 2) == 13.30
assert [round(100*totals[y]/totals[str(y)], 2) for y in (2024,2025)] == [34.24,29.04]
print("PASS  All product and channel cells, sales mix denominators and $8,646.18 fee scenario")

for cat, a in by_cat.items():
    bars = db.execute("""select Anchor,Impact from dashboard where Kind='Bridge' and Category=?
                         order by Step""", [cat]).fetchall()
    assert len(bars) == 8
    running = 0
    for (origin, amount), expected in zip(bars[:-1], [a[2024]] + [a[i] for i in range(6)]):
        assert cents(origin) == running and cents(amount) == expected
        running += expected
    assert running == a[2025] == cents(bars[-1][1]) and bars[-1][0] == 0
print("PASS  All 40 waterfall origins and signed effects, $228,801.74 to $219,833.80")

sizes = Counter(cohorts.values())
earned = Counter()
for buyer, cat, q, cm, _, _ in ledger.values():
    start = cohorts[buyer]
    for age in range(q-start, 4):
        earned[cat, start, age] += cm
points = rows("select Category,Vintage,Period,Cumulative,Buyers from dashboard where Kind='Cohort'")
assert len(points) == len({r[:3] for r in points}) == 80
for cat, vintage, period, value, buyers in points:
    start, age = int(vintage[1])-1, int(period[-1])
    assert 0 <= start < 4 and 0 <= age < 4
    assert buyers == sizes[start] and cents(value) == earned[cat, start, age]
assert [round(sum(earned[c, q, 3] for c in by_cat)/sizes[q]/100, 2)
        for q in (1, 3)] == [116.52, 103.90]
print("PASS  All 80 cohort cells with fixed first-observed denominators and four complete quarters")

# Reproduce the full presentation layer without modifying the checked-in artifacts.
with tempfile.TemporaryDirectory() as temp:
    output = Path(temp) / "analysis.csv"
    db.execute("COPY (SELECT * FROM dashboard ORDER BY ALL) TO ? (HEADER, DELIMITER ',')", [str(output)])
    assert output.read_bytes() == Path("analysis.csv").read_bytes()
print(f"PASS  DuckDB {duckdb.__version__} local rebuild matches analysis.csv byte for byte")

# The workbook packages the waterfall by product, plus contribution per buyer.
with zipfile.ZipFile(next(Path(".").glob("*.twbx"))) as package:
    assert package.testzip() is None
    packaged = list(csv.DictReader(io.StringIO(package.read("Data/contribution.csv").decode())))
products = defaultdict(Counter)
marketplace = Counter()
for (cat, sku, channel), a in q4.items():
    products[sku].update({i: a[i] for i in (*range(6), 2024, 2025)})
    if channel == "Marketplace":
        marketplace[sku] += a["2025"]
steps = [r for r in packaged if r["Kind"] == "Step"]
assert len(steps) == 8 * len(products) == 120
for r in steps:
    a, n = products[r["Product"]], int(r["StepNo"])
    want = a[2024] if n == 1 else a[2025] if n == 8 else a[n-2]
    origin = 0 if n in (1, 8) else a[2024] + sum(a[i] for i in range(n-2))
    assert cents(r["Impact"]) == want and cents(r["Anchor"]) == origin
    assert cents(r["MktNet"]) == (marketplace[r["Product"]] if n > 6 else 0)
buyers = [r for r in packaged if r["Kind"] == "Cohort"]
assert len(buyers) == 16
for r in buyers:
    q, age = int(r["Vintage"][1])-1, int(r["Period"][-1])
    assert abs(float(r["PerBuyer"]) - sum(earned[c, q, age] for c in by_cat)/sizes[q]/100) < 0.0001
print("PASS  Packaged Tableau data matches 120 product steps and 16 buyer values")
