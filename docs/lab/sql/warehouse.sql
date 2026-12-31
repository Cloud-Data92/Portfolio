-- Latest business event vs last received message, one row per order.
CREATE OR REPLACE VIEW analytics.deliveries AS
WITH ranked AS (
 SELECT *, first_value(status) OVER (
   PARTITION BY order_id ORDER BY ingested_at DESC, event_at DESC, record_id
 ) AS latest_received
 FROM analytics.facts WHERE entity='events'
 QUALIFY row_number() OVER (
   PARTITION BY order_id ORDER BY event_at DESC, revision DESC, record_id
 )=1
)
SELECT o.order_id, o.market, o.event_at::DATE AS service_day, o.vendor,
       r.record_id, r.status, r.latest_received, r.event_at, r.ingested_at, r.source_file
FROM analytics.facts o LEFT JOIN ranked r USING(order_id)
WHERE o.entity='orders';

CREATE OR REPLACE VIEW analytics.billing AS
SELECT d.order_id, d.vendor, max(i.expected_cents) AS expected_cents,
       sum(i.amount_cents) AS billed_cents, count(i.record_id) AS lines
FROM analytics.deliveries d LEFT JOIN analytics.facts i
 ON i.entity='invoices' AND d.order_id=i.order_id
GROUP BY d.order_id,d.vendor;

CREATE OR REPLACE VIEW analytics.market_day AS
SELECT d.market,d.service_day,count(*) AS demand,
       count(*) FILTER (WHERE d.status='Delivered') AS delivered,
       max(c.slots) AS slots
FROM analytics.deliveries d JOIN analytics.facts c
 ON c.entity='capacity' AND d.market=c.market AND d.service_day=c.event_at::DATE
GROUP BY d.market,d.service_day;

CREATE OR REPLACE VIEW analytics.route_history AS
SELECT order_id,driver_id,route_id,event_at AS valid_from,
       lead(event_at) OVER (PARTITION BY order_id ORDER BY event_at,record_id) AS valid_to
FROM analytics.facts WHERE entity='snapshots';
