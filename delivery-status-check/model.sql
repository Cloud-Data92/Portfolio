-- Turns raw feed updates into one status per work order.
-- Expects orders, events, identity_map, route_snapshot, route_current and settings(cutoff).

CREATE TABLE status_map AS SELECT * FROM (
    VALUES
        ('Pending', 'Open', 1),
        ('Out for delivery', 'Open', 1),
        ('Missed', 'Missed', 2),
        ('Completed', 'Completed', 3),
        ('Proof of delivery', 'Completed', 3)
) t (status, status_group, strength);

-- Work order numbers repeat across orders, so the key needs both.
CREATE TABLE work_order AS
SELECT
    *,
    order_id || '-' || work_order AS wo_key,
    cancelled = 'N' AS counted
FROM orders;

-- A feed ID is usable only when it points to exactly one work order.
CREATE TABLE key_match AS
SELECT
    feed,
    source_key,
    count(DISTINCT order_id || '-' || work_order) AS matches,
    CASE
        WHEN count(DISTINCT order_id || '-' || work_order) = 1
            THEN min(order_id || '-' || work_order)
    END AS wo_key
FROM identity_map
GROUP BY ALL;

-- Every update gets one result. The first rule that applies wins.
CREATE TABLE updates AS
WITH numbered AS (
    SELECT
        *,
        row_number() OVER (
            PARTITION BY feed, event_key ORDER BY received_utc, event_id
        ) AS copy_no
    FROM events
)

SELECT
    n.*,
    s.status_group,
    s.strength,
    k.wo_key,
    CASE
        WHEN n.copy_no > 1 THEN 'Repeat'
        WHEN n.received_utc > (SELECT cutoff FROM settings) THEN 'Too late'
        WHEN n.event_time_utc IS NULL THEN 'No time'
        WHEN s.status IS NULL THEN 'Unknown status'
        WHEN k.matches IS NULL THEN 'No ID match'
        WHEN k.matches > 1 THEN 'Two ID matches'
        ELSE 'Usable'
    END AS result,
    date_diff('minute', n.event_time_utc, n.received_utc) AS lag_min
FROM numbered n
LEFT JOIN status_map s USING (status)
LEFT JOIN key_match k USING (feed, source_key);

-- What a report shows when it trusts whatever arrived last.
CREATE TABLE last_update AS
SELECT
    wo_key,
    arg_max(status_group, (received_utc, event_id)) AS status_group
FROM updates
WHERE
    wo_key IS NOT NULL
    AND status_group IS NOT NULL
    AND event_time_utc IS NOT NULL
    AND received_utc <= (SELECT cutoff FROM settings)
GROUP BY ALL;

-- Completed beats missed, and missed beats open. Cancelled orders keep their last update.
CREATE TABLE chosen AS
SELECT
    u.wo_key,
    u.status,
    u.status_group,
    u.event_id
FROM updates u
JOIN work_order w USING (wo_key)
WHERE u.result = 'Usable'
QUALIFY row_number() OVER (
    PARTITION BY u.wo_key
    ORDER BY
        CASE WHEN w.counted THEN u.strength ELSE 0 END DESC,
        CASE WHEN w.counted THEN u.event_time_utc END DESC NULLS LAST,
        u.received_utc DESC,
        u.event_key DESC
) = 1;

CREATE TABLE final_status AS
SELECT
    w.*,
    coalesce(l.status_group, 'No status') AS last_group,
    coalesce(c.status_group, 'No status') AS final_group,
    c.status AS final_detail,
    c.event_id AS chosen_event_id,
    w.counted
    AND coalesce(l.status_group, '-') <> coalesce(c.status_group, '-') AS fixed
FROM work_order w
LEFT JOIN last_update l USING (wo_key)
LEFT JOIN chosen c USING (wo_key);

-- Each feed's own last word, compared with the final status. 60 minutes is an example.
CREATE TABLE feed_check AS
WITH feeds AS (
    SELECT unnest(['Order system', 'Carrier app', 'Webhook']) AS feed
),

last_by_feed AS (
    SELECT
        wo_key,
        feed,
        arg_max(status_group, (received_utc, event_id)) AS status_group,
        arg_max(lag_min, (received_utc, event_id)) AS lag_min
    FROM updates
    WHERE result = 'Usable'
    GROUP BY ALL
)

SELECT
    f.wo_key,
    f.counted,
    feeds.feed,
    CASE
        WHEN l.wo_key IS NULL THEN 'Missing'
        WHEN l.status_group <> f.final_group THEN 'Mismatch'
        WHEN l.lag_min > 60 THEN 'Late'
        ELSE 'Match'
    END AS state
FROM final_status f
CROSS JOIN feeds
LEFT JOIN last_by_feed l ON f.wo_key = l.wo_key AND feeds.feed = l.feed;

-- The plan saved the night before, against the routes that ran.
CREATE TABLE route_change AS
SELECT
    route,
    coalesce(s.service_date, c.service_date) AS service_date,
    coalesce(s.market, c.market) AS market,
    s.stops AS planned_stops,
    c.stops AS current_stops,
    CASE
        WHEN c.route IS NULL THEN 'Removed'
        WHEN s.route IS NULL THEN 'Added'
        WHEN s.driver <> c.driver THEN 'Driver changed'
        WHEN s.stops <> c.stops THEN 'Stops changed'
        ELSE 'No change'
    END AS change
FROM route_snapshot s
FULL JOIN route_current c USING (route);
