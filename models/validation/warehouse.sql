SELECT count(*) AS orders, countif(status='Delivered') AS delivered,
       countif(latest_received='Delivered') AS by_arrival
FROM analytics.deliveries;

SELECT r.order_id,r.record_id,r.revision,r.status,r.event_at,r.ingested_at,
       r.source_file,r.file_row,m.checksum
FROM raw.receipts r JOIN raw.manifest m USING(source_file)
WHERE order_id IN ('O-000017','O-000029','O-000031')
ORDER BY order_id,event_at,revision;

SELECT * FROM raw.load_audit ORDER BY loaded_at,source_file;
SELECT * FROM analytics.billing WHERE lines=0 OR billed_cents<>expected_cents;
SELECT * FROM analytics.market_day WHERE demand>slots;
SELECT * FROM analytics.route_history WHERE order_id='O-000041';
