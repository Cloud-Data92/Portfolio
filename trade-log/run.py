"""Run models.sql on the synthetic log and check the results.

The BigQuery SQL is translated to DuckDB, so no cloud account is needed.
"""

import json
from decimal import Decimal

import duckdb
import sqlglot
from pathlib import Path

from make_sample import OUTAGES, build

ROOT = Path(__file__).resolve().parent


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(source):
    db = duckdb.connect(":memory:")
    db.execute("SET TimeZone = 'UTC'")
    for table in ("trades", "price_snapshots"):
        cursor = source.execute(f"SELECT * FROM {table}")
        names = [column[0] for column in cursor.description]
        types = {"id": "BIGINT", "shares": "BIGINT", "dry_run": "BIGINT"}
        text = {"market", "extra", "asset", "up_order_id", "down_order_id"}
        columns = ", ".join(
            f"{name} {types.get(name, 'VARCHAR' if name in text else 'DOUBLE')}" for name in names)
        db.execute(f"CREATE TABLE {table} ({columns})")
        db.executemany(f"INSERT INTO {table} VALUES ({', '.join('?' * len(names))})",
                       cursor.fetchall())
    return db


def expected_positions(source):
    """Rebuild positions in plain Python, without using the SQL."""
    positions = {}
    repeats = 0
    for market, extra in source.execute("SELECT market, extra FROM trades ORDER BY timestamp, id"):
        event = json.loads(extra)
        key = (market, event["side"])
        if event["action"] == "BUY":
            positions[key] = None
        elif positions[key] is None:
            positions[key] = Decimal(str(event["pnl"]))
        else:
            repeats += 1
    return positions, repeats


def main():
    source = build()
    db = load(source)
    for statement in sqlglot.transpile((ROOT / "models.sql").read_text(),
                                       read="bigquery", write="duckdb"):
        db.execute(statement)

    expected, repeats = expected_positions(source)
    actual = {(market, side): pnl for market, side, pnl in
              db.execute("SELECT market, side, pnl FROM positions").fetchall()}
    rows, quotes, events = db.execute("""
        SELECT (SELECT count(*) FROM positions), (SELECT count(*) FROM entry_quotes),
               (SELECT count(*) FROM trade_events)
    """).fetchone()
    require(rows == len(expected), "Positions are missing or duplicated")
    require(actual == expected, "Position profit differs from the raw log")
    require(quotes == rows, "An entry has no earlier quote")
    require(repeats > 0, "The sample should contain repeated settlements")

    gaps = [row[0] for row in db.execute(
        "SELECT missing_minutes FROM feed_gaps ORDER BY gap_start").fetchall()]
    require(gaps == [length for _, length in OUTAGES], f"Feed gaps differ: {gaps}")

    naive, true = db.execute("""
        SELECT (SELECT sum(pnl) FROM trade_events), (SELECT sum(pnl) FROM positions)
    """).fetchone()
    still_open = sum(pnl is None for pnl in expected.values())
    print(f"{events:,} log rows -> {rows:,} positions "
          f"({repeats} repeated settlements ignored, {still_open} still open)")
    print(f"Profit if every row is summed: {naive}. Correct: {true}")
    print(f"Feed gaps found (minutes): {gaps}\n")
    print(db.sql("FROM calibration ORDER BY confidence_band"))
    print("All checks passed.")


if __name__ == "__main__":
    main()
