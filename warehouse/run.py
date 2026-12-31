"""Run the synthetic warehouse exercise locally. No external connections."""
import argparse
import json
from pathlib import Path

import duckdb

from .batches import ROOT, BATCHES, build, checksum

SQL = Path("warehouse")
OUTPUT = Path("docs/lab/replay.json")


def setup(db, manifest):
    db.execute((SQL/"schema.sql").read_text())
    for m in manifest:
        db.execute("INSERT INTO raw.manifest VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
                   list(m.values()))
        saved = db.execute("SELECT checksum FROM raw.manifest WHERE source_file=?",
                           [m["source_file"]]).fetchone()
        if saved != (m["checksum"],):
            raise ValueError("Changed immutable batch. Use a separate lab database.")
    db.execute(Path("models/scenarios/warehouse.sql").read_text())


class SimulatedFailure(Exception):
    pass


def load(db, batch, run, root=ROOT, fail=False):
    files = db.execute("""SELECT source_file, row_count, checksum FROM raw.manifest
                           WHERE batch=? ORDER BY source_file""", [batch]).fetchall()
    if not files:
        raise ValueError("Missing batch")
    audit = []
    db.execute("BEGIN")
    try:
        for source, expected, digest in files:
            actual = checksum(root/source)
            audit.append([run, source, 0, actual, 0])
            if actual != digest:
                raise ValueError("Checksum mismatch")
            db.execute("""CREATE OR REPLACE TEMP TABLE incoming AS
                SELECT * EXCLUDE(file_row_number), ? AS source_file, file_row_number AS file_row
                FROM read_parquet(?,file_row_number=true)""", [source, str(root/source)])
            n, rejects, invalid = db.execute("""
              SELECT count(*), count(*) FILTER (WHERE record_id IS NULL OR
                (entity<>'capacity' AND order_id IS NULL)),
                count(*) FILTER (WHERE synthetic IS NOT TRUE OR event_at IS NULL OR
                  ingested_at IS NULL OR ingested_at<event_at OR revision IS NULL OR
                  entity IS DISTINCT FROM ? OR market IS NULL OR status IS NULL OR
                  status NOT IN ('Ordered','Booked','Assigned','Final','Charge','Credit',
                                 'En route','Shipped','Canceled','Delivered'))
              FROM incoming""", [Path(source).stem]).fetchone()
            audit[-1][2], audit[-1][4] = n, rejects
            if n != expected or invalid:
                raise ValueError("Source contract failed")
            db.execute((SQL/"merge.sql").read_text())
            if fail:
                raise SimulatedFailure("Interrupted after first file")
        db.executemany("INSERT INTO raw.load_audit VALUES (?,?,?,?,now(),'COMMITTED',?)", audit)
        db.execute("COMMIT")
    except Exception:
        db.execute("ROLLBACK")
        if audit:
            db.executemany("INSERT INTO raw.load_audit VALUES (?,?,?,?,now(),'FAILED',?)", audit)
        raise


def exercise(db, manifest, root=ROOT):
    setup(db, manifest)
    steps = []
    for i, title in enumerate(["Late batch", "Load failed", "Retry committed", "Replay verified"]):
        run = f"LAB-{i+1:02}"
        try:
            load(db, BATCHES[int(i>0)], run, root, fail=i == 1)
        except SimulatedFailure:
            if i != 1:
                raise
        n, done, naive = db.execute("""SELECT count(*), countif(status='Delivered'),
                countif(latest_received='Delivered') FROM analytics.deliveries""").fetchone()
        facts, = db.execute("SELECT count(*) FROM analytics.facts").fetchone()
        rejected, = db.execute("SELECT count(*) FROM staging.rejections").fetchone()
        raw, = db.execute("SELECT count(*) FROM raw.receipts").fetchone()
        # Parquet encodings can vary by platform. The actual load audit retains
        # the exact Parquet digest. Publish the paired canonical CSV digest.
        rows = db.execute("""SELECT a.run_id, a.source_file, a.row_count, m.csv_sha256,
                                  a.status, a.rejection_count
                           FROM raw.load_audit a JOIN raw.manifest m USING (source_file)
                           WHERE a.run_id=? ORDER BY a.source_file""", [run]).fetchall()
        trace = db.execute("""SELECT order_id,status,latest_received,record_id,event_at,ingested_at
             FROM analytics.deliveries WHERE order_id IN ('O-000017','O-000029','O-000031')
             ORDER BY order_id""").fetchall()
        steps.append(dict(title=title, run=run, orders=n, delivered=done, naive=naive, facts=facts,
                          rejected=rejected, raw=raw, audit=rows, trace=trace))
    for field in ["raw", "facts", "delivered", "trace"]:
        assert steps[0][field] == steps[1][field] and steps[2][field] == steps[3][field]
    assert steps[0]["delivered"] < n == steps[2]["delivered"]
    assert steps[3]["naive"] < n and rejected > 0
    assert db.execute("SELECT count(*) FROM analytics.route_history").fetchone()[0] == 2*n
    assert db.execute("SELECT sum(demand) FROM analytics.market_day").fetchone()[0] == n
    assert db.execute("SELECT count(*) FROM analytics.billing WHERE lines=0").fetchone()[0] == n//43
    assert db.execute("SELECT count(*) FROM analytics.facts WHERE entity='events'").fetchone()[0] == n*2+n//31
    assert raw == sum(m["row_count"] for m in manifest)
    assert db.execute("SELECT count(*) FROM analytics.route_history WHERE valid_to<=valid_from").fetchone()[0]==0
    return json.dumps(steps, default=str, indent=2)+"\n"


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    root=ROOT
    manifest=build(root)
    # Fresh demonstration database each time. Replays happen inside the same database.
    db=duckdb.connect()
    report=exercise(db,manifest)
    if args.check:
        assert OUTPUT.read_text()==report, "Refresh the website evidence with make generate"
    else:
        OUTPUT.write_text(report)
        # Replace only the owned demo schemas by exporting a fresh database file.
        import os
        import tempfile
        with tempfile.TemporaryDirectory(dir="build") as tmp:
            db.execute(f"ATTACH '{tmp}/out.db' AS lab")
            db.execute("COPY FROM DATABASE memory TO lab")
            db.execute("DETACH lab")
            os.replace(tmp+"/out.db","build/synthetic.duckdb")
    print("run      orders   delivered   facts    receipts   rejected")
    for s in json.loads(report):
        print(s["run"],s["orders"],s["delivered"],s["facts"],s["raw"],s["rejected"],sep="    ")
