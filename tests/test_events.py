import json
import unittest
from collections import Counter
from scripts.events import build, OUT, fixtures, normalize


class BulletinReplay(unittest.TestCase):
    def test_reproducible(self):
        self.assertEqual(build(), OUT.read_text())

    def test_cross_feed_keys(self):
        rows = [normalize(*f) for f in fixtures()]
        self.assertEqual(rows[1][:3], rows[2][:3])
        self.assertEqual(rows[1][3].isoformat(), "2025-12-12T09:01:00+00:00")

    def test_routing_and_reopen(self):
        for minutes, (first, again) in json.loads(build()).items():
            self.assertEqual(first["stored"], 9)
            self.assertEqual(again["stored"], 9)
            counts = Counter(r[5] for r in first["trace"])
            self.assertEqual(counts["Preview"], {"0":6,"4":4,"10":3}[minutes])
            self.assertEqual(counts["Duplicate"], 2)
            self.assertEqual(counts["Missing ID"], 1)
            self.assertEqual(Counter(r[5] for r in again["trace"]), {"Duplicate":11,"Missing ID":1})
