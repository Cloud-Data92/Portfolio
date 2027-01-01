"""Build the data, run the SQL, then check every answer a second way in plain Python."""
import csv
import io
import zipfile
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

import duckdb

import generate

HERE = Path(__file__).resolve().parent
SQL = (HERE / "model.sql").read_text()
TABLES = ("orders", "events", "identity_map", "route_snapshot", "route_current")
GROUP = {"Pending": "Open", "Out for delivery": "Open", "Missed": "Missed",
         "Completed": "Completed", "Proof of delivery": "Completed"}
STRENGTH = {"Open": 1, "Missed": 2, "Completed": 3}


def build(load, cutoff):
    db = duckdb.connect()
    load(db)
    db.execute("CREATE TABLE settings AS SELECT ?::timestamp AS cutoff", [cutoff])
    db.execute(SQL)
    return db


def load_files(db):
    for name in TABLES:
        db.execute(f"CREATE TABLE {name} AS SELECT * FROM read_csv('{generate.OUT / name}.csv', header = true)")


def read(name):
    with open(generate.OUT / f"{name}.csv") as f:
        return list(csv.DictReader(f))


def when(text):
    return datetime.fromisoformat(text) if text else None


def recount(cutoff):
    """The same rules as model.sql, written separately."""
    matches = defaultdict(set)
    for r in read("identity_map"):
        matches[r["feed"], r["source_key"]].add(f"{r['order_id']}-{r['work_order']}")
    results, usable, last, seen = Counter(), defaultdict(list), {}, set()
    for e in sorted(read("events"), key=lambda e: (e["received_utc"], int(e["event_id"]))):
        received, happened = when(e["received_utc"]), when(e["event_time_utc"])
        orders = matches[e["feed"], e["source_key"]]
        copy = (e["feed"], e["event_key"])
        if copy in seen:
            result = "Repeat"
        elif received > cutoff:
            result = "Too late"
        elif not happened:
            result = "No time"
        elif e["status"] not in GROUP:
            result = "Unknown status"
        elif len(orders) != 1:
            result = "Two ID matches" if orders else "No ID match"
        else:
            result = "Usable"
        seen.add(copy)
        results[result] += 1
        group = GROUP.get(e["status"])
        if len(orders) == 1 and happened and group and received <= cutoff:
            last[min(orders)] = group
        if result == "Usable":
            usable[min(orders)].append((STRENGTH[group], happened, received, e["event_key"], group))
    status = {}
    for o in read("orders"):
        key, counted = f"{o['order_id']}-{o['work_order']}", o["cancelled"] == "N"
        found = usable.get(key)
        best = max(found, key=(lambda u: u[:4]) if counted else (lambda u: u[2:4])) if found else None
        status[key] = counted, last.get(key, "No status"), best[4] if best else "No status"
    return results, status


def check_model(db):
    results, status = recount(generate.CUTOFF)
    assert dict(db.execute("SELECT result, count(*) FROM updates GROUP BY ALL").fetchall()) == dict(results)
    rows = db.execute("SELECT wo_key, counted, last_group, final_group FROM final_status").fetchall()
    assert {k: tuple(v) for k, *v in rows} == status
    counted = [s for s in status.values() if s[0]]
    figures = dict(
        counted=len(counted),
        by_last=round(100 * sum(s[1] == "Completed" for s in counted) / len(counted), 1),
        by_final=round(100 * sum(s[2] == "Completed" for s in counted) / len(counted), 1),
        fixed=sum(s[1] != s[2] for s in counted))
    assert figures == dict(counted=5635, by_last=86.0, by_final=92.0, fixed=337)
    print(f"PASS  {sum(results.values()):,} updates and {len(status):,} work orders match a separate Python count")
    print("PASS  86.0% completed by last update, 92.0% by final status, 337 work orders fixed")
    changes = dict(db.execute("SELECT change, count(*) FROM route_change GROUP BY ALL").fetchall())
    planned, running = len(read("route_snapshot")), len(read("route_current"))
    assert planned - changes["Removed"] + changes["Added"] == running
    assert db.execute("SELECT sum(planned_stops) = sum(current_stops) FROM route_change").fetchone()[0]
    print(f"PASS  {planned:,} planned routes - {changes['Removed']} removed + {changes['Added']} added = {running:,} run")


# (order, status, happened, received, repeated update ID)
CASES = [
    ("late miss", "Pending", "08:00", "08:01", None), ("late miss", "Completed", "10:00", "10:01", None),
    ("late miss", "Missed", "09:30", "10:15", None),
    ("missed", "Pending", "08:00", "08:01", None), ("missed", "Missed", "09:00", "09:02", None),
    ("pending", "Pending", "08:00", "08:01", None),
    ("cancelled", "Completed", "09:00", "09:01", None), ("cancelled", "Pending", "10:00", "10:01", None),
    ("repeat", "Completed", "09:00", "09:01", "R1"), ("repeat", "Completed", "09:00", "09:40", "R1"),
    ("no match", "Completed", "09:00", "09:01", None),
    ("after cutoff", "Missed", "09:00", "09:01", None), ("after cutoff", "Completed", "11:00", "23:30", None),
    ("bad status", "STATUS_99", "09:00", "09:01", None), ("no time", "Completed", None, "09:01", None),
    ("fast clock", "Completed", "09:10", "09:06", None),
]
EXPECTED = {
    "late miss": ("Missed", "Completed"), "missed": ("Missed", "Missed"), "pending": ("Open", "Open"),
    "cancelled": ("Open", "Open"), "repeat": ("Completed", "Completed"), "no match": ("No status", "No status"),
    "after cutoff": ("Missed", "Missed"), "bad status": ("No status", "No status"),
    "no time": ("No status", "No status"), "fast clock": ("Completed", "Completed"), "silent": ("No status", "No status"),
}


def check_cases():
    day = "2026-09-07"

    def load(cases):
        def fill(db):
            db.execute("CREATE TABLE orders (order_id text, work_order int, cancelled text)")
            db.executemany("INSERT INTO orders VALUES (?, 1, ?)",
                           [(k, "Y" if k == "cancelled" else "N") for k in EXPECTED])
            db.execute("CREATE TABLE events (event_id int, feed text, source_key text, event_key text, "
                       "status text, event_time_utc timestamp, received_utc timestamp)")
            db.executemany("INSERT INTO events VALUES (?, 'Webhook', ?, ?, ?, ?, ?)", [
                (i, order, copy or f"E{i}", status, at and f"{day} {at}", f"{day} {received}")
                for i, (order, status, at, received, copy) in enumerate(cases)])
            db.execute("CREATE TABLE identity_map AS SELECT 'Webhook' AS feed, order_id AS source_key, order_id, "
                       "1 AS work_order FROM orders WHERE order_id <> 'no match'")
            for table in ("route_snapshot", "route_current"):
                db.execute(f"CREATE TABLE {table} (route text, service_date date, market text, driver text, stops int)")
        return fill

    def answers(db):
        return {k: (a, b) for k, a, b in db.execute("SELECT order_id, last_group, final_group FROM final_status").fetchall()}

    evening = f"{day} 20:00"
    assert answers(build(load(CASES), evening)) == EXPECTED
    repeat = next(c for c in CASES if c[0] == "repeat")
    assert answers(build(load(CASES + [repeat]), evening)) == EXPECTED, "a repeat changed something"
    next_day = answers(build(load(CASES), "2026-09-08 20:00"))
    assert next_day["after cutoff"][1] == "Completed", "a later cutoff should see the completion"
    print(f"PASS  {len(EXPECTED)} small cases, including repeats, a later cutoff and a cancelled order")


def check_workbook(db):
    """The Tableau file carries its own data. It has to agree with the SQL."""
    with zipfile.ZipFile(HERE / "delivery-status-check.twbx") as book:
        assert book.testzip() is None
        rows = list(csv.DictReader(io.StringIO(book.read("Data/messages.csv").decode())))
        routes = list(csv.DictReader(io.StringIO(book.read("Data/routes.csv").decode())))
    shown = {r["WO"]: (r["Latest"], r["Final"]) for r in rows if r["Kind"] == "Feed" and r["WO"]}
    model = db.execute("SELECT wo_key, last_group, final_group FROM final_status").fetchall()
    assert shown == {k: (a, b) for k, a, b in model}
    feeds = Counter((r["Feed"], r["State"]) for r in rows if r["Kind"] == "Feed" and r["WO"])
    assert feeds == {(f, s): n for f, s, n in db.execute("SELECT feed, state, count(*) FROM feed_check GROUP BY ALL").fetchall()}
    assert Counter(r["Change"] for r in routes) == dict(db.execute("SELECT change, count(*) FROM route_change GROUP BY ALL").fetchall())
    print("PASS  The Tableau workbook shows the same statuses, feed checks and routes")


if __name__ == "__main__":
    generate.main()
    database = build(load_files, str(generate.CUTOFF))
    check_model(database)
    check_cases()
    check_workbook(database)
