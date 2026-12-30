-- The two PolyBot tables this project reads, as the bot created them in SQLite.
-- Order details sit in trades.extra as JSON, one row per BUY, SELL or SETTLE.

CREATE TABLE trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp REAL NOT NULL,
    market TEXT NOT NULL,
    up_price REAL,
    down_price REAL,
    total_cost REAL,
    profit_pct REAL,
    shares INTEGER,
    investment REAL,
    expected_profit REAL,
    dry_run INTEGER DEFAULT 1,
    up_order_id TEXT,
    down_order_id TEXT,
    extra TEXT,
    asset TEXT DEFAULT 'btc'
);

CREATE TABLE price_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp REAL NOT NULL,
    market TEXT,
    up_ask REAL,
    down_ask REAL,
    total_ask REAL,
    btc_price REAL
);
