-- BigQuery GoogleSQL. Synthetic records only.
-- One script, temporary tables only. Run the entire file in a fresh session.
-- Units are UTC timestamps and delivery counts. Read README.md for assumptions.

-- 01   Generate 600 promises per day from January through March 2025.
-- Every delivery has a booking and a dispatch. Some lack a terminal event.
CREATE TEMP TABLE promises AS
WITH seeds AS (
  SELECT
    delivery_id,
    DIV(delivery_id - 1, 600) AS day_number,
    MOD(MOD(delivery_id * 13, 47), 3) AS carrier_index
  FROM UNNEST(GENERATE_ARRAY(1, 54000)) AS delivery_id
)
SELECT
  delivery_id,
  CASE carrier_index WHEN 0 THEN 'A' WHEN 1 THEN 'B' ELSE 'C' END AS carrier,
  TIMESTAMP_ADD(TIMESTAMP '2025-01-01 17:00:00+00', INTERVAL day_number DAY) AS promised_at,
  MOD(delivery_id * 37, 121) - 108 + carrier_index * 4 AS offset_minutes
FROM seeds;

-- One event ID per business event. IDs divisible by 23 repeat their terminal scan.
-- A delayed dispatch message can reach the warehouse after the final scan.
CREATE TEMP TABLE raw_messages AS
WITH emitted AS (
  SELECT
    delivery_id,
    carrier,
    promised_at,
    delivery_id * 10 + step_id AS event_id,
    CASE
      WHEN step_id = 1 THEN 'BOOKED'
      WHEN step_id = 2 THEN 'DISPATCHED'
      WHEN MOD(delivery_id, 29) = 0 THEN 'FAILED'
      ELSE 'DELIVERED'
    END AS event_status,
    CASE step_id
      WHEN 1 THEN TIMESTAMP_SUB(promised_at, INTERVAL 8 HOUR)
      WHEN 2 THEN TIMESTAMP_SUB(promised_at, INTERVAL 4 HOUR)
      ELSE TIMESTAMP_ADD(promised_at, INTERVAL offset_minutes MINUTE)
    END AS occurred_at,
    CASE
      WHEN step_id = 2 AND MOD(delivery_id, 19) = 0 THEN 480
      WHEN attempt = 2 THEN 17
      ELSE 2
    END AS lag_minutes
  FROM promises
  CROSS JOIN UNNEST([1, 2, 3]) AS step_id
  CROSS JOIN UNNEST([1, 2]) AS attempt
  WHERE (step_id <> 3 OR MOD(delivery_id, 89) <> 0)
    AND (attempt = 1 OR (step_id = 3 AND MOD(delivery_id, 23) = 0))
)
SELECT
  delivery_id, event_id, carrier, promised_at, event_status, occurred_at,
  TIMESTAMP_ADD(occurred_at, INTERVAL lag_minutes MINUTE) AS ingested_at
FROM emitted;

-- 02   Keep the first receipt of each event. Preserve event time separately.
CREATE TEMP TABLE events AS
SELECT delivery_id, event_id, carrier, promised_at, event_status, occurred_at, ingested_at
FROM raw_messages
QUALIFY ROW_NUMBER() OVER (
  PARTITION BY event_id ORDER BY ingested_at
) = 1;

-- One snapshot row per delivery. A delivery keeps its original promise date
-- even if a scan arrives later. Ties resolve by receipt time, then event ID.
CREATE TEMP TABLE delivery_fact
PARTITION BY promise_date
CLUSTER BY carrier, delivery_id AS
SELECT
  delivery_id, carrier, DATE(promised_at) AS promise_date,
  promised_at, occurred_at, event_status,
  event_status = 'DELIVERED' AND occurred_at <= promised_at AS on_time
FROM events
QUALIFY ROW_NUMBER() OVER (
  PARTITION BY delivery_id
  ORDER BY occurred_at DESC, ingested_at DESC, event_id DESC
) = 1;

-- Counterfactual. What would the same de-duplicated stream report if ordered
-- by arrival alone? Expose affected delivery IDs to support investigation.
CREATE TEMP TABLE conflicts AS
WITH by_arrival AS (
  SELECT delivery_id, event_status, occurred_at, ingested_at
  FROM events
  QUALIFY ROW_NUMBER() OVER (
    PARTITION BY delivery_id ORDER BY ingested_at DESC, event_id DESC
  ) = 1
)
SELECT
  f.delivery_id, f.event_status AS correct_status, f.occurred_at AS closed_at,
  a.event_status AS arrival_status, a.occurred_at AS dispatched_at,
  a.ingested_at AS dispatch_received_at
FROM delivery_fact AS f
JOIN by_arrival AS a USING (delivery_id)
WHERE a.event_status <> f.event_status;

-- 03   Baseline. Rebuild the requested week directly from the message log.
-- This fixture has at most one terminal event per delivery. The repeated
-- terminal event has the same payload, so it leaves both MAX values intact.
CREATE TEMP TABLE weekly_baseline AS
WITH per_delivery AS (
  SELECT
    delivery_id, carrier, promised_at,
    MAX(IF(event_status = 'DELIVERED', occurred_at, NULL)) AS delivered_at,
    MAX(IF(event_status = 'FAILED', 1, 0)) AS failed_flag
  FROM raw_messages
  WHERE promised_at >= TIMESTAMP '2025-03-25 00:00:00+00'
    AND promised_at <  TIMESTAMP '2025-04-01 00:00:00+00'
  GROUP BY delivery_id, carrier, promised_at
)
SELECT
  DATE(promised_at) AS promise_date, carrier,
  COUNT(*) AS scheduled,
  COUNT(delivered_at) AS delivered,
  COUNTIF(delivered_at <= promised_at) AS on_time,
  SUM(failed_flag) AS failed,
  COUNTIF(delivered_at IS NULL AND failed_flag = 0) AS still_open
FROM per_delivery
GROUP BY promise_date, carrier;

-- 04   The same report from the fact table, filtered on its date partition.
CREATE TEMP TABLE weekly_from_fact AS
SELECT
  promise_date, carrier,
  COUNT(*) AS scheduled,
  COUNTIF(event_status = 'DELIVERED') AS delivered,
  COUNTIF(on_time) AS on_time,
  COUNTIF(event_status = 'FAILED') AS failed,
  COUNTIF(event_status IN ('BOOKED', 'DISPATCHED')) AS still_open
FROM delivery_fact
WHERE promise_date >= DATE '2025-03-25'
  AND promise_date <  DATE '2025-04-01'
GROUP BY promise_date, carrier;

-- 05   Stop on broken keys, bad timestamps, drift or dropped groups.
ASSERT (SELECT COUNT(*) = 163715 AND COUNT(DISTINCT event_id) = 161394
        FROM raw_messages) AS 'Unexpected message or event count';

ASSERT (SELECT COUNT(*) = COUNT(DISTINCT event_id) AND COUNT(*) = 161394
        FROM events) AS 'Missing or duplicated events';

ASSERT (SELECT COUNT(*) = 0 FROM raw_messages
        WHERE occurred_at > ingested_at OR occurred_at IS NULL OR ingested_at IS NULL
           OR promised_at IS NULL OR delivery_id IS NULL OR carrier IS NULL
           OR event_status IS NULL) AS 'Required value or timestamp violation';

ASSERT (SELECT COUNT(*) = 54000 AND COUNT(DISTINCT delivery_id) = 54000
               AND COUNT(DISTINCT promise_date) = 90
        FROM delivery_fact) AS 'Delivery grain or date coverage failed';

ASSERT (SELECT COUNT(*) = 2811 AND COUNTIF(correct_status = 'DELIVERED') = 2714
               AND COUNTIF(correct_status = 'FAILED') = 97
               AND COUNTIF(arrival_status = 'DISPATCHED') = 2811
        FROM conflicts) AS 'Unexpected number or type of status conflicts';

ASSERT (SELECT COUNT(*) = 21 AND SUM(scheduled) = 4200
               AND SUM(delivered) = 4009 AND SUM(on_time) = 3482
               AND SUM(failed) = 144 AND SUM(still_open) = 47
               AND COUNTIF(on_time > delivered OR scheduled <> delivered + failed + still_open) = 0
        FROM weekly_from_fact) AS 'Weekly totals failed reconciliation';

ASSERT (SELECT COUNT(*) = 0 FROM (
  SELECT * FROM weekly_baseline EXCEPT DISTINCT SELECT * FROM weekly_from_fact
)) AS 'Baseline has unmatched rows';

ASSERT (SELECT COUNT(*) = 0 FROM (
  SELECT * FROM weekly_from_fact EXCEPT DISTINCT SELECT * FROM weekly_baseline
)) AS 'Fact report has unmatched rows';

-- The rate denominator is delivered only. A delivery exactly on the promise
-- counts as on time. A group with zero deliveries has an undefined rate.
SELECT
  promise_date, carrier, scheduled, delivered, on_time,
  delivered - on_time AS late, failed, still_open,
  ROUND(100 * SAFE_DIVIDE(on_time, delivered), 2) AS on_time_pct
FROM weekly_from_fact
ORDER BY promise_date, carrier;
