-- SQLite demo: moving-average inventory cost for synthetic long-only trades.
-- Trades must be complete, with no short sales, fees or corporate actions.
-- This is not tax-lot accounting. Date then trade_id defines execution order.

WITH RECURSIVE ordered AS (
    SELECT *,
           ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY trade_date, trade_id) AS seq
    FROM trades
),
inventory(ticker, seq, shares_held, position_cost) AS (
    SELECT ticker, 0, 0, 0.0 FROM companies
    UNION ALL
    SELECT t.ticker, t.seq,
           i.shares_held + CASE t.side WHEN 'BUY' THEN t.quantity ELSE -t.quantity END,
           CASE
               WHEN t.side = 'BUY' THEN i.position_cost + t.quantity * t.fill_price
               WHEN t.quantity = i.shares_held THEN 0.0
               ELSE i.position_cost * (i.shares_held - t.quantity) / NULLIF(i.shares_held, 0)
           END
    FROM inventory AS i
    JOIN ordered AS t ON t.ticker = i.ticker AND t.seq = i.seq + 1
),
last_trade AS (
    SELECT ticker, MAX(seq) AS seq FROM ordered GROUP BY ticker
),
latest AS (
    SELECT ticker, close AS latest_close
    FROM daily_prices AS p
    WHERE trade_date = (SELECT MAX(trade_date) FROM daily_prices WHERE ticker = p.ticker)
)
SELECT
    i.ticker,
    c.company_name,
    c.sector,
    i.shares_held,
    ROUND(i.position_cost / i.shares_held, 2) AS avg_cost_per_share,
    ROUND(l.latest_close, 2) AS latest_close,
    ROUND(i.shares_held * l.latest_close, 2) AS market_value,
    ROUND(i.shares_held * l.latest_close - i.position_cost, 2) AS unrealized_pnl,
    ROUND(100.0 * (i.shares_held * l.latest_close - i.position_cost)
          / NULLIF(i.position_cost, 0), 1) AS unrealized_pnl_pct
FROM inventory AS i
JOIN last_trade AS t ON t.ticker = i.ticker AND t.seq = i.seq
JOIN companies AS c ON c.ticker = i.ticker
JOIN latest AS l ON l.ticker = i.ticker
WHERE i.shares_held > 0
ORDER BY unrealized_pnl DESC, i.ticker;
