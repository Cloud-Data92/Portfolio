import unittest
from datetime import datetime
import duckdb
import sqlglot
from run_cases import SQL_DIR

def query(number, statement=0):
    path = next(SQL_DIR.glob(f"{number:02}_*.sql"))
    return sqlglot.parse(path.read_text(), read="bigquery")[statement].sql(dialect="duckdb")


class DeliveryTest(unittest.TestCase):
    def setUp(self):
        self.db = duckdb.connect()
        self.addCleanup(self.db.close)
        self.db.execute("""
            SET TimeZone = 'UTC';
            CREATE SCHEMA portfolio_demo;
            CREATE TABLE portfolio_demo.stores AS
                SELECT 's' AS store_id, 'Demo' AS market, 'America/New_York' AS time_zone;
            CREATE TABLE portfolio_demo.deliveries(delivery_id VARCHAR, store_id VARCHAR, created_ts TIMESTAMPTZ);
            CREATE TABLE portfolio_demo.delivery_status_events(event_id INT, delivery_id VARCHAR, status VARCHAR,
                event_ts TIMESTAMPTZ, ingested_ts TIMESTAMPTZ);
        """)

    def deliveries(self, *ids):
        self.db.executemany("INSERT INTO portfolio_demo.deliveries VALUES (?, 's', '2026-06-22 12:00:00+00')",
                            [(i,) for i in ids])

    def events(self, *rows):
        self.db.executemany("INSERT INTO portfolio_demo.delivery_status_events VALUES (?, ?, ?, ?, ?)",
                            [(i, d, status, event, received) for i, (d, status, event, received) in enumerate(rows)])

    def test_eventual_outcome_and_denominators(self):
        self.deliveries("retry", "miss", "pending", "canceled")
        self.events(("retry", "MISSED", "2026-06-22 14:00+00", "2026-06-22 14:00+00"),
                    ("retry", "COMPLETED", "2026-06-28 14:00+00", "2026-06-28 14:00+00"),
                    ("miss", "MISSED", "2026-06-22 15:00+00", "2026-06-22 15:00+00"),
                    ("miss", "CANCELED", "2026-06-22 16:00+00", "2026-06-22 16:00+00"),
                    ("canceled", "CANCELED", "2026-06-22 16:00+00", "2026-06-22 16:00+00"))
        self.assertEqual(self.db.execute(query(11)).fetchone(), ("s","Demo",4,1,1,1,1,25.0,50.0))
        self.assertIn(("MISSED", "CANCELED", 1), self.db.execute(query(11, 1)).fetchall())

    def test_dwell_discards_bad_pairs_without_losing_coverage(self):
        self.deliveries("two-visits","no-departure","too-long","ambiguous")
        def row(d, status, time):
            ts = "2026-06-22 " + time + "+00"
            return (d, status, ts, ts)
        a, b = "ARRIVED_PICKUP", "DEPARTED_PICKUP"
        self.events(*[row(*r) for r in [
            ("two-visits",b,"11:00:00"), ("two-visits",a,"12:00:00"),
            ("two-visits",a,"12:00:00"), ("two-visits",b,"12:15:00"),
            ("two-visits",a,"13:00:00"), ("two-visits",b,"13:40:00"),
            ("no-departure",a,"12:00:00"),
            ("too-long",a,"12:00:00"), ("too-long",b,"15:00:01"),
            ("ambiguous",a,"12:00:00"), ("ambiguous",a,"12:10:00"), ("ambiguous",b,"12:20:00")
        ]])
        row = self.db.execute(query(13)).fetchone()
        self.assertEqual((row[2], row[3], row[-1]), (4, 15, 75))
        self.assertEqual(self.db.execute(query(13, 1)).fetchall(), [(8, 1, 15.0, 15.0)])


    def test_ingested_backfill_same_timestamp_and_repeat_batch(self):
        self.db.execute('''
            CREATE TABLE portfolio_demo.raw_order_events(
                order_id INT, work_order_id INT, business_date DATE,
                market_id INT, carrier_id INT, store_id INT, vehicle_id INT,
                delivery_status VARCHAR, invoiced_amount INT,
                updated_timestamp TIMESTAMP, source_version INT, ingested_timestamp TIMESTAMP
            );
            CREATE TABLE portfolio_demo.curated_order_detail AS
                SELECT * EXCLUDE (ingested_timestamp) FROM portfolio_demo.raw_order_events;
            INSERT INTO portfolio_demo.raw_order_events VALUES
             (1, 1, '2026-06-01', 1, 1, 1, 1, 'OLD', 1, '2026-06-01', 1, '2026-06-21');
        ''')
        sql = query(10)
        params = {"last_successful_refresh": datetime(2026, 6, 21), "batch_cutoff": datetime(2026, 6, 24)}
        self.db.execute(sql, params)
        self.db.execute('''
            INSERT INTO portfolio_demo.raw_order_events VALUES
             (1, 1, '2026-06-02', 1, 1, 1, 1, 'CORRECTED', 1, '2026-06-01', 2, '2026-06-22'),
             (NULL, 1, '2026-06-02', 1, 1, 1, 1, 'BAD', 1, '2026-06-01', 3, '2026-06-22');
        ''')
        for _ in range(2):
            self.db.execute(sql, params)
        self.assertEqual(self.db.execute('''
            SELECT CAST(business_date AS VARCHAR), delivery_status, source_version
            FROM portfolio_demo.curated_order_detail
        ''').fetchall(), [("2026-06-02", "CORRECTED", 2)])


if __name__ == "__main__":
    unittest.main()
