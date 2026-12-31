"""Expand the website ledger into two immutable synthetic deliveries of five feeds."""
import csv
import hashlib
import json
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

import duckdb

ROOT = Path("build/synthetic")
FIELDS = ("entity,record_id,order_id,market,vendor,event_at,ingested_at,revision,"
          "status,driver_id,route_id,amount_cents,expected_cents,slots,synthetic").split(",")
BATCHES = ["20251229T000000Z", "20251229T060000Z"]


def checksum(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(root=ROOT, ledger=Path("docs/lab/ledger.json")):
    data = json.loads(ledger.read_text())
    feeds = defaultdict(list)
    volumes = defaultdict(int)
    for i, (day, z, minute, seed, v, sku, miles) in enumerate(data["rows"], 1):
        oid = f"O-{i:06d}"
        market, vendor = data["markets"][z], ["Kiteway", "Juniper Run", "Ochre Post"][v]
        t = datetime.fromisoformat(data["dates"][day]) + timedelta(minutes=minute)
        volumes[market, t.date()] += 1

        def emit(entity, key, status, at=0, batch=0, rev=1, driver=None, route=None,
                 amount=None, expected=None, delay=1):
            when = t + timedelta(minutes=at)
            arrival = datetime(2025, 12, 29, 4) if batch else when + timedelta(minutes=delay)
            feeds[batch, entity].append([entity, key, oid, market, vendor, when, arrival,
                                         rev, status, driver, route, amount, expected, None, True])

        emit("orders", oid, "Ordered", amount=[4800, 9200, 6500, 11500, 3600, 7800][sku])
        emit("events", "R-"+oid, "En route", 45)
        if i % 13 == 0:
            feeds[0, "events"].append(feeds[0, "events"][-1].copy())
        if i % 37 == 0:
            emit("events", None, "Delivered", 102)
        if i % 17 == 0:
            emit("events", "P-"+oid, "Delivered", 102, 1)
        elif i % 29 == 0:
            emit("events", "P-"+oid, "Canceled", 102)
            emit("events", "P-"+oid, "Delivered", 102, 1, 2)
        else:
            emit("events", "P-"+oid, "Delivered", 102)
        if i % 31 == 0:
            emit("events", "S-"+oid, "Shipped", 10, 1)
        driver = f"D-{seed%997}"
        emit("snapshots", "A-"+oid, "Assigned", 25, driver=driver, route=f"RT-{z}-{day}")
        emit("snapshots", "B-"+oid, "Final", 102, 1,
             driver=driver if i % 41 else "D-X", route=f"RT-{z}-{day}")
        expected = [700, 800, 900][v] + 25*miles + 100*(day >= 14) + 125*(z >= 6)
        if i % 43:
            emit("invoices", "I-"+oid, "Charge", 150,
                 amount=expected+250*(i % 11 == 0), expected=expected)
            if i % 55 == 0:
                emit("invoices", "C-"+oid, "Credit", 160, amount=-250, expected=expected)
            if i % 47 == 0:
                feeds[0, "invoices"].append(feeds[0, "invoices"][-1].copy())
    for (market, date), n in volumes.items():
        at = datetime.combine(date, datetime.min.time())
        feeds[0, "capacity"].append(["capacity", f"{market}-{date}", None, market,
                                     None, at, at, 1, "Booked", None, None, None,
                                     None, round(n * (1.12 if date.day % 3 else .85)), True])
    db = duckdb.connect()
    manifest = []
    for (b, entity), rows in sorted(feeds.items()):
        folder = root / BATCHES[b]
        folder.mkdir(exist_ok=True, parents=True)
        path = folder / f"{entity}.csv"
        with path.open("w", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(FIELDS)
            writer.writerows(rows)
        parquet = path.with_suffix(".parquet")
        db.execute("CREATE OR REPLACE TABLE feed AS FROM read_csv(?,all_varchar=true)", [str(path)])
        db.sql("""SELECT * REPLACE(event_at::TIMESTAMP AS event_at,
                    ingested_at::TIMESTAMP AS ingested_at, revision::INTEGER AS revision,
                    amount_cents::INTEGER AS amount_cents,expected_cents::INTEGER AS expected_cents,
                    slots::INTEGER AS slots,synthetic::BOOLEAN AS synthetic) FROM feed""").write_parquet(str(parquet))
        manifest.append(dict(batch=BATCHES[b], entity=entity, source_file=str(parquet.relative_to(root)),
                             row_count=len(rows), checksum=checksum(parquet), csv_sha256=checksum(path),
                             synthetic=True, seed=data["seed"]))
    (root/"manifest.json").write_text(json.dumps(manifest, indent=2)+"\n")
    with (root/"manifest.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["batch", "entity", "source_file", "row_count", "checksum"])
        for m in manifest:
            writer.writerow([m["batch"], m["entity"], m["source_file"].replace(".parquet",".csv"),
                             m["row_count"], m["csv_sha256"]])
    return manifest
