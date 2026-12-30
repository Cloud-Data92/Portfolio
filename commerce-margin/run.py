"""Build the commerce model from orders.csv and check it against expected.json.

Usage: python run.py [--out NEW_FOLDER]
"""

import argparse
import json
from decimal import Decimal
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent
EXPECTED = json.loads((ROOT / "expected.json").read_text())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(break_rows=False):
    db = duckdb.connect(":memory:")
    db.read_csv(str(ROOT / "orders.csv"), all_varchar=True).create_view("source_csv")
    db.execute("CREATE TEMP TABLE raw_orders AS FROM source_csv")
    if break_rows:
        db.execute("""
            INSERT INTO raw_orders SELECT * FROM source_csv WHERE OrderID = 'ORD-000001';
            UPDATE raw_orders SET NetSales = '0.01' WHERE OrderID = 'ORD-000002';
            UPDATE raw_orders SET Channel = NULL WHERE OrderID = 'ORD-000003';
        """)
    db.execute((ROOT / "model.sql").read_text())
    issues = dict(db.execute(
        "SELECT issue, count(*) FROM inspected WHERE issue IS NOT NULL GROUP BY 1"
    ).fetchall())
    return db, issues


def check_bad_rows_are_caught():
    db, issues = load(break_rows=True)
    db.close()
    # Both copies of a duplicated order are rejected.
    require(issues == {"duplicate order": 2, "receipt mismatch": 1, "missing value": 1}, issues)


def check_totals(db):
    orders = EXPECTED["distinct_order_ids"]
    counts = db.execute("""
        SELECT (SELECT count(*) FROM fact_order),
               (SELECT count(DISTINCT order_id) FROM fact_order),
               (SELECT sum(orders) FROM monthly)
    """).fetchone()
    require(counts == (orders, orders, orders), f"Order counts differ: {counts}")

    for year, n, net, profit, aov, margin in db.execute("FROM annual ORDER BY 1").fetchall():
        want = EXPECTED["year"][str(year)]
        require(
            (n, net, profit, aov, margin)
            == (want["orders"], Decimal(want["net_usd"]), Decimal(want["profit_usd"]),
                want["aov_usd"], want["gross_margin_pct"]),
            f"{year} totals differ",
        )

    for year, channel, n, net, profit in db.execute("""
        SELECT year(month_start), channel, sum(orders), sum(net_usd), sum(profit_usd)
        FROM monthly GROUP BY ALL
    """).fetchall():
        want = EXPECTED["channel"][f"{year} / {channel}"]
        require(
            (n, net, profit)
            == (want["orders"], Decimal(want["net_usd"]), Decimal(want["profit_usd"])),
            f"{year} {channel} totals differ",
        )


def export(db, folder):
    folder.mkdir(parents=True, exist_ok=False)
    for table in ("dim_date", "dim_product", "fact_order", "monthly"):
        path = str(folder / f"{table}.parquet")
        db.sql(f"FROM {table} ORDER BY ALL").write_parquet(path, compression="zstd")
        difference = db.sql(f"""
            (FROM read_parquet('{path}') EXCEPT ALL FROM {table})
            UNION ALL
            (FROM {table} EXCEPT ALL FROM read_parquet('{path}'))
        """).fetchall()
        require(not difference, f"{table} changed on export")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, help="write Parquet tables to a new folder")
    args = parser.parse_args()

    check_bad_rows_are_caught()
    db, issues = load()
    require(not issues, issues)
    check_totals(db)
    if args.out:
        export(db, args.out)
    print(db.sql("FROM annual ORDER BY 1"))
    print("All checks passed.")


if __name__ == "__main__":
    main()
