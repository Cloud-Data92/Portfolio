"""Generate a synthetic PolyBot log with faults the model has to handle.

Two weeks of 5-minute markets, written in the bot's own table layout.
Seeded, so every run produces the same rows.
"""

import json
import random
import sqlite3
from pathlib import Path

START = 1_772_323_200  # 2026-03-01 00:00 UTC
WINDOW = 300
WINDOWS = 14 * 24 * 12
# Feed outages, in minutes from the start: (first missing minute, length)
OUTAGES = [(2_950, 47), (9_402, 12), (15_733, 128)]
FEE = 0.02


def build(path=":memory:"):
    rng = random.Random(14)
    db = sqlite3.connect(path)
    db.executescript((Path(__file__).parent / "schema.sql").read_text())
    missing = {m for first, length in OUTAGES for m in range(first, first + length)}

    btc = 84_000.0
    trades, prices = [], []
    for n in range(WINDOWS):
        opened = START + n * WINDOW
        market = f"btc-updown-5m-{opened}"
        up = rng.uniform(0.38, 0.62)
        for minute in range(5):
            btc *= 1 + rng.gauss(0, 0.0004)
            up = min(0.9, max(0.1, up + rng.gauss(0, 0.02)))
            if n * 5 + minute not in missing:
                up_ask, down_ask = round(up + 0.01, 2), round(1 - up + 0.01, 2)
                prices.append((opened + minute * 60 + rng.random(), market, up_ask, down_ask,
                               round(up_ask + down_ask, 2), round(btc, 2)))
            if minute != 2 or rng.random() > 0.35 or n * 5 + minute in missing:
                continue

            side = rng.choice(["UP", "DOWN"])
            ask = up_ask if side == "UP" else down_ask
            price = round(min(0.95, ask + rng.choice([0, 0, 0, 0.01, 0.02])), 2)
            shares = rng.randint(5, 20)
            cost = round(price * shares, 2)
            confidence = round(rng.uniform(0.55, 0.85), 3)
            bought = opened + minute * 60 + rng.uniform(5, 50)
            quote = (up_ask, down_ask, round(up_ask + down_ask, 2))

            def log(when, details):
                trades.append((when, market, *quote, shares, cost, 1,
                               json.dumps({"side": side, **details})))

            log(bought, {"action": "BUY", "price": price, "confidence": confidence})
            if rng.random() < 0.01:
                continue  # the bot stopped before the outcome was written
            won = rng.random() < 0.5 + 0.55 * (confidence - 0.5)
            if rng.random() < 0.18:
                exit_price = round(price + (0.12 if won else -0.12), 2)
                log(bought + rng.uniform(20, 90),
                    {"action": "SELL", "pnl": round(shares * exit_price - cost, 2)})
                continue
            winner = side if won else ("DOWN" if side == "UP" else "UP")
            pnl = round(shares * (1 - FEE) - cost if won else -cost, 2)
            settled = opened + WINDOW + rng.uniform(5, 40)
            outcome = {"action": "SETTLE", "result": f"{winner}_WON", "pnl": pnl}
            log(settled, outcome)
            if rng.random() < 0.04:
                log(settled + rng.uniform(30, 400), outcome)  # logged again after a restart

    trades.sort(key=lambda row: row[0])
    db.executemany("""INSERT INTO trades (timestamp, market, up_price, down_price, total_cost,
                      shares, investment, dry_run, extra) VALUES (?,?,?,?,?,?,?,?,?)""", trades)
    db.executemany("""INSERT INTO price_snapshots (timestamp, market, up_ask, down_ask,
                      total_ask, btc_price) VALUES (?,?,?,?,?,?)""", prices)
    db.commit()
    return db
