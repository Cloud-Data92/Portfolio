CREATE SCHEMA IF NOT EXISTS raw;
CREATE SCHEMA IF NOT EXISTS staging;
CREATE SCHEMA IF NOT EXISTS analytics;
CREATE TABLE IF NOT EXISTS raw.manifest(
 batch VARCHAR, entity VARCHAR, source_file VARCHAR PRIMARY KEY, row_count BIGINT,
 checksum VARCHAR, csv_sha256 VARCHAR, synthetic BOOLEAN, seed INTEGER
);
CREATE TABLE IF NOT EXISTS raw.load_audit(
 run_id VARCHAR, source_file VARCHAR, row_count BIGINT, checksum VARCHAR,
 loaded_at TIMESTAMPTZ DEFAULT current_timestamp, status VARCHAR, rejection_count BIGINT,
 PRIMARY KEY(run_id, source_file)
);
CREATE TABLE IF NOT EXISTS raw.receipts(
 entity VARCHAR, record_id VARCHAR, order_id VARCHAR, market VARCHAR, vendor VARCHAR,
 event_at TIMESTAMP, ingested_at TIMESTAMP, revision INTEGER, status VARCHAR,
 driver_id VARCHAR, route_id VARCHAR, amount_cents INTEGER, expected_cents INTEGER,
 slots INTEGER, synthetic BOOLEAN, source_file VARCHAR, file_row BIGINT,
 PRIMARY KEY(source_file,file_row)
);
CREATE OR REPLACE VIEW staging.rejections AS
 SELECT * FROM raw.receipts WHERE record_id IS NULL OR (entity <> 'capacity' AND order_id IS NULL);
CREATE OR REPLACE VIEW staging.valid AS
 SELECT * FROM raw.receipts WHERE record_id IS NOT NULL AND (entity='capacity' OR order_id IS NOT NULL);
CREATE TABLE IF NOT EXISTS analytics.facts AS FROM staging.valid LIMIT 0;
CREATE UNIQUE INDEX IF NOT EXISTS grain ON analytics.facts(entity,record_id);
