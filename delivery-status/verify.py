"""Offline verification for delivery_outcomes.sql. No external database or API."""
import argparse
import csv
import io
import json
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import duckdb
import sqlglot
from sqlglot import exp
from sqlglot.errors import ErrorLevel


ROOT = Path(__file__).resolve().parent
START = date(2025, 1, 1)
WEEK = date(2025, 3, 25)
STOP = date(2025, 4, 1)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def run_sql(db):
    """Run modeled logic without claiming a BigQuery execution plan."""
    statements = sqlglot.parse((ROOT / "delivery_outcomes.sql").read_text(), read="bigquery")
    assertions = 0
    report = None
    for stmt in statements:
        if isinstance(stmt, exp.Alias) and stmt.this.name.upper() == "ASSERT":
            # The pinned parser represents ASSERT (SELECT ...) AS 'message' as an alias.
            result = stmt.this.expressions[0].sql("duckdb", unsupported_level=ErrorLevel.RAISE)
            check(db.execute(result).fetchall() == [(True,)], stmt.alias)
            assertions += 1
        elif isinstance(stmt, exp.Create):
            props = stmt.args["properties"]
            check(any(isinstance(p, exp.TemporaryProperty) for p in props.expressions),
                  "Only temporary tables may be created")
            # Storage layout has no equivalent in the in-memory check.
            props.set("expressions", [
                p for p in props.expressions
                if not isinstance(p, (exp.PartitionedByProperty, exp.ClusterProperty))
            ])
            db.execute(stmt.sql("duckdb", unsupported_level=ErrorLevel.RAISE))
        elif isinstance(stmt, exp.Select):
            db.execute(stmt.sql("duckdb", unsupported_level=ErrorLevel.RAISE))
            fields = [x[0] for x in db.description]
            report = [dict(zip(fields, row)) for row in db.fetchall()]
        else:
            raise ValueError(f"Unexpected statement {type(stmt).__name__}")
    check(assertions == 8 and report is not None, "Missing SQL checks or final query")
    return report, assertions


def pct(numerator, denominator):
    if not denominator:
        return None
    return float((Decimal(100) * numerator / denominator).quantize(
        Decimal(".01"), rounding=ROUND_HALF_UP))


def independent_checks(db, report):
    """Reconstruct each final outcome directly from the synthetic fixture rules."""
    quarter, week, groups = Counter(), Counter(), defaultdict(Counter)
    conflict_ids = set()
    expected_id = 0
    endpoint_matches = 0
    for num, carrier, promise, observed, status, timely in db.execute("""
        SELECT delivery_id, carrier,
               CAST(promised_at AS TIMESTAMP), CAST(occurred_at AS TIMESTAMP),
               event_status, on_time
        FROM delivery_fact ORDER BY delivery_id
    """).fetchall():
        expected_id += 1
        day = START + timedelta(days=(expected_id - 1) // 600)
        due = datetime(day.year, day.month, day.day, 17)
        index = (expected_id * 13 % 47) % 3
        label = "ABC"[index]
        minutes = (expected_id * 37 % 121) - 108 + index * 4
        if expected_id % 89 == 0:
            state, minutes = "DISPATCHED", -240
        elif expected_id % 29 == 0:
            state = "FAILED"
        else:
            state = "DELIVERED"
        hit = state == "DELIVERED" and minutes <= 0
        endpoint_matches += int(hit and minutes == 0)
        check((num, carrier, promise, observed, status, timely) == (
            expected_id, label, due, due + timedelta(minutes=minutes), state, hit
        ), f"Outcome mismatch at delivery {expected_id}")
        closed = state != "DISPATCHED"
        if closed and num % 19 == 0:
            conflict_ids.add(num)
        counts = {
            "scheduled": 1, "delivered": int(state == "DELIVERED"),
            "on_time": int(hit), "late": int(state == "DELIVERED" and not hit),
            "failed": int(state == "FAILED"), "still_open": int(not closed)
        }
        quarter.update(counts)
        if WEEK <= day < STOP:
            week.update(counts)
            groups[(day, carrier)].update(counts)

    check(expected_id == 54000 and endpoint_matches > 0, "Incomplete outcome coverage")
    actual_conflicts = set(x[0] for x in db.execute("SELECT delivery_id FROM conflicts").fetchall())
    check(actual_conflicts == conflict_ids, "Incorrect list of reopened deliveries")
    check(len(report) == len(groups), "Weekly group count changed")
    for row in report:
        expected = groups.pop((row["promise_date"], row["carrier"]))
        for col, count in expected.items():
            check(row[col] == count, f"Daily count mismatch in {col} for {row}")
        check(row["on_time_pct"] == pct(expected["on_time"], expected["delivered"]),
              f"Daily rate mismatch for {row}")
    check(not groups, "Unmatched daily results")
    for window in (quarter, week):
        window["on_time_pct"] = pct(window["on_time"], window["delivered"])
    return dict(quarter), dict(week), endpoint_matches


def export_contents(db, report, assertions):
    quarter, week, equal_at_due = independent_checks(db, report)
    messages, unique_events, week_messages = db.execute("""
        SELECT COUNT(*), COUNT(DISTINCT event_id),
               COUNTIF(CAST(promised_at AS DATE) BETWEEN DATE '2025-03-25' AND DATE '2025-03-31')
        FROM raw_messages
    """).fetchone()
    conflicts, delivered, failed = db.execute("""
        SELECT COUNT(*), COUNTIF(correct_status='DELIVERED'), COUNTIF(correct_status='FAILED')
        FROM conflicts
    """).fetchone()
    metrics = {
        "source": "Deterministic synthetic data only",
        "engine": f"DuckDB {duckdb.__version__} via SQLGlot {sqlglot.__version__}",
        "bigquery_executed": False,
        "time_zone": "UTC",
        "quarter": {
            "first_date": str(START), "last_date": str(STOP - timedelta(days=1)),
            "promise_dates": (STOP - START).days, "raw_messages": messages,
            "unique_events": unique_events, "retries": messages - unique_events, **quarter,
        },
        "conflicts": {
            "closed_reported_open": conflicts, "delivered_reported_open": delivered,
            "failed_reported_open": failed,
            "open_by_arrival": quarter["still_open"] + conflicts,
            "open_by_occurrence": quarter["still_open"],
        },
        "week": {
            "first_date": str(WEEK), "last_date": str(STOP - timedelta(days=1)),
            "promise_dates": (STOP - WEEK).days, "matching_raw_messages": week_messages, **week,
        },
        "checks": {
            "sql_assertions_passed": assertions, "independently_checked_deliveries": quarter["scheduled"],
            "on_time_at_exact_deadline": equal_at_due, "matched_day_carrier_groups": len(report),
            "unmatched_groups": 0,
        },
    }
    daily = io.StringIO()
    writer = csv.DictWriter(daily, list(report[0]), lineterminator="\n")
    writer.writeheader()
    for row in report:
        writer.writerow({**row, "on_time_pct": f"{row['on_time_pct']:.2f}"})

    trace = io.StringIO()
    db.execute("""
        SELECT delivery_id, event_id, event_status,
               CAST(occurred_at AS TIMESTAMP) AS occurred_utc,
               CAST(ingested_at AS TIMESTAMP) AS received_utc,
               CAST(promised_at AS TIMESTAMP) AS promised_utc
        FROM raw_messages
        WHERE delivery_id IN (19, 23, 89, 437)
        ORDER BY delivery_id, ingested_at
    """)
    writer = csv.writer(trace, lineterminator="\n")
    writer.writerow(x[0] for x in db.description)
    writer.writerows(db.fetchall())
    return {
        "metrics.json": json.dumps(metrics, indent=2) + "\n",
        "daily.csv": daily.getvalue(),
        "event_trace.csv": trace.getvalue(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=Path, help="Write verified files into a NEW directory")
    args = parser.parse_args()
    with duckdb.connect(":memory:", config={"enable_external_access": False}) as db:
        db.execute("SET TimeZone='UTC'")
        report, checks = run_sql(db)
        outputs = export_contents(db, report, checks)
    if args.export:
        args.export.mkdir(parents=True, exist_ok=False)
        for name, text in outputs.items():
            (args.export / name).write_text(text, encoding="utf-8")
    else:
        for name, text in outputs.items():
            check((ROOT / "evidence" / name).read_text(encoding="utf-8") == text,
                  f"Stored evidence differs from results in {name}")
    print("PASS    8 SQL checks, 54,000 delivery outcomes, 21 daily carrier rows")
    print("Local SQL logic verified. No BigQuery job, storage or cost measurement.")


if __name__ == "__main__":
    main()
