import sqlite3
import unittest
from pathlib import Path

HERE = Path(__file__).parent


class PositionTest(unittest.TestCase):
    def check_trades(self, trades):
        with sqlite3.connect(":memory:") as con:
            con.executescript((HERE / "schema.sql").read_text())
            con.execute("INSERT INTO companies VALUES ('A','Company A','Demo')")
            con.execute("INSERT INTO daily_prices VALUES ('A','2025-01-02',25,25,25,25,100)")
            con.executemany("INSERT INTO trades VALUES (?, '2025-01-02', 'A', ?, ?, ?)",
                            [(i, *row) for i, row in enumerate(trades, 1)])
            return con.execute((HERE / "queries/03_portfolio_pnl.sql").read_text()).fetchone()

    def test_reopened_position_resets_cost(self):
        row = self.check_trades([("BUY", 10, 10), ("SELL", 10, 15), ("BUY", 10, 20)])
        self.assertEqual((row[3], row[4], row[7]), (10, 20, 50))

    def test_partial_sale_preserves_average_before_new_buy(self):
        row = self.check_trades([("BUY", 10, 10), ("SELL", 5, 15), ("BUY", 5, 20)])
        self.assertEqual((row[3], row[4], row[7]), (10, 15, 100))

    def test_closed_position_not_reported(self):
        self.assertIsNone(self.check_trades([("BUY", 4, 10), ("SELL", 4, 15)]))
