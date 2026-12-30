-- BigQuery GoogleSQL. Turns PolyBot's raw log into one trusted row per position.

-- 01  Unpack the JSON once so nothing downstream has to.
CREATE TEMP TABLE trade_events AS
SELECT
  id AS event_id,
  TIMESTAMP_MILLIS(CAST(timestamp * 1000 AS INT64)) AS event_at,
  market,
  JSON_VALUE(extra, '$.side') AS side,
  JSON_VALUE(extra, '$.action') AS action,
  CAST(JSON_VALUE(extra, '$.price') AS FLOAT64) AS price,
  CAST(JSON_VALUE(extra, '$.confidence') AS FLOAT64) AS confidence,
  CAST(JSON_VALUE(extra, '$.pnl') AS NUMERIC) AS pnl,
  shares,
  investment
FROM trades;

-- 02  One row per position. A restart can log the same settlement twice,
-- so keep the first outcome. A position with no outcome stays OPEN.
CREATE TEMP TABLE positions AS
WITH outcomes AS (
  SELECT market, side, action, event_at, pnl
  FROM trade_events
  WHERE action IN ('SELL', 'SETTLE')
  QUALIFY ROW_NUMBER() OVER (
    PARTITION BY market, side ORDER BY event_at, event_id
  ) = 1
)
SELECT
  b.event_id AS position_id,
  b.market,
  b.side,
  b.event_at AS opened_at,
  o.event_at AS closed_at,
  b.confidence,
  b.price AS entry_price,
  b.shares,
  b.investment,
  o.pnl,
  CASE
    WHEN o.market IS NULL THEN 'OPEN'
    WHEN o.pnl > 0 THEN 'WIN'
    ELSE 'LOSS'
  END AS result
FROM trade_events AS b
LEFT JOIN outcomes AS o
  ON o.market = b.market AND o.side = b.side AND o.event_at >= b.event_at
WHERE b.action = 'BUY';

-- 03  Compare each entry with the last quote seen before it.
CREATE TEMP TABLE entry_quotes AS
SELECT
  p.position_id,
  p.entry_price,
  IF(p.side = 'UP', s.up_ask, s.down_ask) AS quoted_price,
  p.entry_price - IF(p.side = 'UP', s.up_ask, s.down_ask) AS slippage
FROM positions AS p
JOIN price_snapshots AS s
  ON s.market = p.market
  AND TIMESTAMP_MILLIS(CAST(s.timestamp * 1000 AS INT64)) <= p.opened_at
QUALIFY ROW_NUMBER() OVER (
  PARTITION BY p.position_id ORDER BY s.timestamp DESC
) = 1;

-- 04  Find gaps in a feed that should write once a minute.
CREATE TEMP TABLE feed_gaps AS
WITH ordered AS (
  SELECT
    TIMESTAMP_MILLIS(CAST(timestamp * 1000 AS INT64)) AS seen_at,
    LAG(TIMESTAMP_MILLIS(CAST(timestamp * 1000 AS INT64))) OVER (ORDER BY timestamp) AS previous_at
  FROM price_snapshots
)
SELECT
  previous_at AS gap_start,
  seen_at AS gap_end,
  CAST(ROUND(TIMESTAMP_DIFF(seen_at, previous_at, SECOND) / 60) AS INT64) - 1 AS missing_minutes
FROM ordered
WHERE TIMESTAMP_DIFF(seen_at, previous_at, SECOND) > 90;

-- 05  Did the model's confidence match what happened?
CREATE TEMP TABLE calibration AS
SELECT
  FLOOR(confidence * 10) / 10 AS confidence_band,
  COUNT(*) AS closed_positions,
  ROUND(100 * AVG(confidence), 1) AS predicted_pct,
  ROUND(100 * COUNTIF(result = 'WIN') / COUNT(*), 1) AS actual_pct
FROM positions
WHERE result <> 'OPEN'
GROUP BY confidence_band;
