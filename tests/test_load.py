import json
import tempfile
import unittest
from pathlib import Path

import duckdb
from warehouse.batches import build, BATCHES, checksum
from warehouse.run import setup, load
from scripts.generate import generate


class BatchTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.db = duckdb.connect()
        self.addCleanup(self.db.close)
        self.files = build(self.root)
        setup(self.db, self.files)

    def test_csv_parquet_equivalence(self):
        self.assertEqual(generate(), json.loads(Path("docs/lab/ledger.json").read_text()))
        for f in self.files:
            p = self.root/f["source_file"]
            csv = p.with_suffix(".csv")
            self.assertEqual(checksum(csv), f["csv_sha256"])
            self.assertEqual(checksum(p), f["checksum"])
            self.assertEqual(self.db.execute("""SELECT count(*) FROM (
               FROM read_csv(?, header=true) EXCEPT ALL FROM read_parquet(?))""",
               [str(csv),str(p)]).fetchone()[0], 0)

    def test_checksum_prevents_partial_commit(self):
        f = self.root/self.files[1]["source_file"]
        f.write_bytes(b"corrupt synthetic fixture")
        with self.assertRaisesRegex(ValueError,"Checksum"):
            load(self.db,BATCHES[0],"broken",self.root)
        self.assertEqual(self.db.sql("FROM raw.receipts").shape[0],0)
        self.assertEqual(self.db.sql("FROM raw.load_audit WHERE status='FAILED'").shape[0],2)

    def test_out_of_order_file_replay(self):
        for i,b in enumerate([1,0,0,1]):
            load(self.db,BATCHES[b],str(i),self.root)
        for table in ("raw.receipts","analytics.facts"):
            self.assertEqual(self.db.sql(f"FROM {table} WHERE entity='events' AND record_id='P-O-000029'").shape[0],
                             2 if table.startswith("raw") else 1)
        self.assertEqual(self.db.execute("SELECT status,latest_received FROM analytics.deliveries WHERE order_id='O-000031'").fetchone(),("Delivered","Shipped"))
        self.assertEqual(self.db.execute("SELECT revision FROM analytics.facts WHERE record_id='P-O-000029'").fetchone(),(2,))
