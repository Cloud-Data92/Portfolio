"""Seeded, fictional order ledger. Every scenario uses these same keys."""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path
from random import Random

OUT = Path("docs/lab/ledger.json")


def generate(scale=1, seed=7301):
    rng = Random(seed)
    rows = []
    markets = ["Pine Reach", "Lake Vale", "Eastmere", "Westbank", "Bell Quay",
               "Ash Field", "Southport", "Fox Hollow", "Reed Bay"]
    for day in range(28):
        for zone in range(9):
            mean = [13, 25, 17, 19, 36, 20, 14, 25, 16][zone]
            mean *= [0.82, 0.91, 1, 1, 1.15, 1.32, 1.08][day % 7]
            n = max(4, round(rng.gauss(mean, mean * .12) * scale))
            for _ in range(n):
                minute = round(rng.triangular(360, 1199, 810))
                rows.append([day, zone, minute, rng.randrange(100000000),
                             rng.choice([0, 0, 0, 1, 1, 2]), rng.randrange(6),
                             round(rng.triangular(1, 26, 6))])
    return dict(seed=seed, scale=scale, markets=markets,
                dates=[(date(2025, 12, 1) + timedelta(days=i)).isoformat() for i in range(28)],
                columns=["day", "zone", "minute", "draw", "vendor", "sku", "miles"],
                rows=sorted(rows))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--scale", type=int, default=1)
    p.add_argument("--output", type=Path, default=OUT)
    a = p.parse_args()
    if a.scale < 1:
        p.error("scale must be positive")
    data = generate(a.scale)
    a.output.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(len(data["rows"]), "orders written to", a.output)
