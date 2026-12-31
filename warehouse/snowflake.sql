-- PERSONAL PROJECT · SYNTHETIC ONLY · NOT EXECUTED.
-- Run sections deliberately with SnowSQL variable substitution enabled.
-- Use a fresh namespace only. Stop if any CREATE below fails.
CREATE DATABASE MC_SYNTHETIC_LAB;
USE DATABASE MC_SYNTHETIC_LAB;
CREATE SCHEMA RAW;
CREATE SCHEMA STAGING;
CREATE SCHEMA ANALYTICS;
USE SCHEMA RAW;
CREATE WAREHOUSE MC_SYNTHETIC_XS WAREHOUSE_SIZE='XSMALL'
  AUTO_SUSPEND=60 AUTO_RESUME=TRUE INITIALLY_SUSPENDED=TRUE;
-- Optional, BEFORE using compute, if an authorized admin can create monitors:
-- CREATE RESOURCE MONITOR MC_SYNTHETIC_LIMIT WITH CREDIT_QUOTA=1
--   FREQUENCY=MONTHLY START_TIMESTAMP=IMMEDIATELY TRIGGERS ON 100 PERCENT DO SUSPEND_IMMEDIATE;
-- ALTER WAREHOUSE MC_SYNTHETIC_XS SET RESOURCE_MONITOR=MC_SYNTHETIC_LIMIT;
USE WAREHOUSE MC_SYNTHETIC_XS;
ALTER SESSION SET TIMEZONE='UTC';
CREATE FILE FORMAT RAW.CSV_FMT TYPE=CSV SKIP_HEADER=1
 FIELD_OPTIONALLY_ENCLOSED_BY='"' EMPTY_FIELD_AS_NULL=TRUE;
CREATE STAGE RAW.DROPZONE FILE_FORMAT=RAW.CSV_FMT;
CREATE TABLE RAW.MANIFEST (
 batch VARCHAR, entity VARCHAR, source_file VARCHAR, row_count NUMBER, checksum VARCHAR
);
CREATE TABLE RAW.LOAD_AUDIT (
 run_id VARCHAR,source_file VARCHAR,row_count NUMBER,checksum VARCHAR,
 loaded_at TIMESTAMP_LTZ,status VARCHAR,rejection_count NUMBER
);
CREATE TABLE RAW.RECEIPTS (
 entity VARCHAR, record_id VARCHAR, order_id VARCHAR, market VARCHAR, vendor VARCHAR,
 event_at TIMESTAMP_NTZ, ingested_at TIMESTAMP_NTZ, revision INTEGER, status VARCHAR,
 driver_id VARCHAR, route_id VARCHAR, amount_cents INTEGER, expected_cents INTEGER,
 slots INTEGER, synthetic BOOLEAN, source_file VARCHAR, file_row NUMBER
);
CREATE TEMPORARY TABLE LANDING LIKE RAW.RECEIPTS;
CREATE TABLE ANALYTICS.FACTS LIKE RAW.RECEIPTS;
CREATE VIEW STAGING.REJECTIONS AS
 SELECT * FROM RAW.RECEIPTS WHERE record_id IS NULL OR (entity<>'capacity' AND order_id IS NULL);
CREATE VIEW STAGING.WINNERS AS
 SELECT * FROM RAW.RECEIPTS
 WHERE record_id IS NOT NULL AND (entity='capacity' OR order_id IS NOT NULL)
 QUALIFY ROW_NUMBER() OVER (PARTITION BY entity,record_id
 ORDER BY revision DESC,ingested_at DESC,source_file DESC,file_row)=1;
CREATE VIEW ANALYTICS.DELIVERIES AS
 SELECT o.order_id,e.record_id,e.status,e.event_at,e.ingested_at,e.source_file
 FROM ANALYTICS.FACTS o LEFT JOIN ANALYTICS.FACTS e
 ON o.order_id=e.order_id AND e.entity='events'
 WHERE o.entity='orders'
 QUALIFY ROW_NUMBER() OVER (PARTITION BY o.order_id
 ORDER BY e.event_at DESC,e.revision DESC,e.record_id)=1;
CREATE VIEW ANALYTICS.ROUTE_HISTORY AS
 SELECT order_id,driver_id,route_id,event_at AS valid_from,
 LEAD(event_at) OVER (PARTITION BY order_id ORDER BY event_at,record_id) AS valid_to
 FROM ANALYTICS.FACTS WHERE entity='snapshots';

-- root = absolute build/synthetic directory without trailing slash.
PUT 'file://&{root}/manifest.csv' @RAW.DROPZONE AUTO_COMPRESS=FALSE;
COPY INTO RAW.MANIFEST FROM @RAW.DROPZONE/manifest.csv ON_ERROR=ABORT_STATEMENT;

-- Repeat from here with batch=20251229T000000Z then 20251229T060000Z.
-- Use a fresh run variable for each attempt. Set simulate to TRUE to exercise rollback.
PUT 'file://&{root}/&{batch}/*.csv' @RAW.DROPZONE/&{batch}/ AUTO_COMPRESS=FALSE;
TRUNCATE TABLE LANDING;
COPY INTO LANDING FROM (
 SELECT $1,$2,$3,$4,$5,$6::TIMESTAMP_NTZ,$7::TIMESTAMP_NTZ,$8::INTEGER,$9,$10,$11,
 $12::INTEGER,$13::INTEGER,$14::INTEGER,$15::BOOLEAN,METADATA$FILENAME,METADATA$FILE_ROW_NUMBER
 FROM @RAW.DROPZONE/&{batch}/
) FORCE=TRUE ON_ERROR=ABORT_STATEMENT;

EXECUTE IMMEDIATE $$
DECLARE
  bad_batch EXCEPTION (-20001,'Manifest mismatch or simulated failure');
  errors INTEGER;
BEGIN
  BEGIN TRANSACTION;
  SELECT COUNT(*) INTO :errors FROM
    (SELECT * FROM RAW.MANIFEST WHERE batch='&{batch}') m
    FULL JOIN (SELECT source_file,COUNT(*) AS n FROM LANDING GROUP BY source_file) s
    ON m.source_file=s.source_file
    WHERE n IS NULL OR m.row_count IS NULL OR n<>m.row_count;
  IF (errors > 0) THEN RAISE bad_batch; END IF;
  MERGE INTO RAW.RECEIPTS t USING LANDING s
   ON t.source_file=s.source_file AND t.file_row=s.file_row
   WHEN NOT MATCHED THEN INSERT ALL BY NAME;
  IF (&{simulate}) THEN RAISE bad_batch; END IF;
  MERGE INTO ANALYTICS.FACTS t USING
   (SELECT w.* FROM STAGING.WINNERS w JOIN
    (SELECT DISTINCT entity,record_id FROM LANDING) k USING(entity,record_id)) s
   ON t.entity=s.entity AND t.record_id=s.record_id
   WHEN MATCHED AND (t.source_file<>s.source_file OR t.file_row<>s.file_row)
    THEN UPDATE ALL BY NAME
   WHEN NOT MATCHED THEN INSERT ALL BY NAME;
  INSERT INTO RAW.LOAD_AUDIT
   SELECT '&{run}',s.source_file,COUNT(*),m.checksum,CURRENT_TIMESTAMP(),'COMMITTED',
    COUNT_IF(s.record_id IS NULL OR (s.entity<>'capacity' AND s.order_id IS NULL))
   FROM LANDING s JOIN RAW.MANIFEST m USING(source_file) GROUP BY s.source_file,m.checksum;
  COMMIT;
  RETURN 'COMMITTED';
EXCEPTION WHEN OTHER THEN
  ROLLBACK;
  BEGIN TRANSACTION;
  INSERT INTO RAW.LOAD_AUDIT
   SELECT '&{run}',s.source_file,COUNT(*),m.checksum,CURRENT_TIMESTAMP(),'FAILED',
    COUNT_IF(s.record_id IS NULL OR (s.entity<>'capacity' AND s.order_id IS NULL))
   FROM LANDING s LEFT JOIN RAW.MANIFEST m USING(source_file) GROUP BY s.source_file,m.checksum;
  COMMIT;
  RAISE;
END;
$$;

SELECT * FROM RAW.LOAD_AUDIT ORDER BY loaded_at,source_file;
SELECT COUNT(*),COUNT_IF(status='Delivered') FROM ANALYTICS.DELIVERIES;
SELECT entity,record_id,COUNT(*) FROM ANALYTICS.FACTS GROUP BY 1,2 HAVING COUNT(*)>1;
-- End repeat section. Teardown is separate to avoid accidental deletion.
