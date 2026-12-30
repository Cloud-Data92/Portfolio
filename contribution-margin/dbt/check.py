"""Compare the dbt tables with the results already published for this project."""
import csv
from decimal import Decimal
from pathlib import Path

import duckdb

here = Path(__file__).resolve().parent
db = duckdb.connect(str(here / "contribution.duckdb"), read_only=True)


def cents(value):
    return int(Decimal(value) * 100)


with open(here.parent / "analysis.csv", newline="") as f:
    published = list(csv.DictReader(f))

sales = {
    (r["Category"], r["Product"], r["Channel"]):
        tuple(cents(r[c]) for c in ("PriorSales", "Sales", "PriorCM", "Contribution"))
    for r in published if r["Kind"] == "Sales"
}
built = {r[:3]: r[3:] for r in db.execute("""
    select category, product, channel, sales_2024_cents, sales_2025_cents,
           contribution_2024_cents, contribution_2025_cents
    from q4_contribution""").fetchall()}
if built != sales:
    raise SystemExit("FAIL  Product and channel totals differ from analysis.csv")
print(f"PASS  All {len(built)} product and channel rows match analysis.csv")

steps = {}
for r in published:
    if r["Kind"] == "Bridge":
        n = int(r["Step"][:2])
        steps[n] = steps.get(n, 0) + cents(r["Impact"])
if dict(db.execute("select step_no, amount_cents from q4_waterfall").fetchall()) != steps:
    raise SystemExit("FAIL  Waterfall steps differ from analysis.csv")
print(f"PASS  All {len(steps)} waterfall steps match, ${steps[1]/100:,.2f} to ${steps[8]/100:,.2f}")
