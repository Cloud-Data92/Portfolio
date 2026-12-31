-- Each Parquet file has stable zero-based positions. Preserve source retries.
MERGE INTO raw.receipts t USING incoming s
ON t.source_file=s.source_file AND t.file_row=s.file_row
WHEN NOT MATCHED THEN INSERT BY NAME;

-- Recompute only touched keys across all revisions, including prior batches.
CREATE OR REPLACE TEMP VIEW winners AS
 SELECT v.* FROM staging.valid v
 SEMI JOIN incoming i USING(entity,record_id)
 QUALIFY row_number() OVER (
   PARTITION BY v.entity,v.record_id
   ORDER BY v.revision DESC,v.ingested_at DESC,v.source_file DESC,v.file_row ASC
 )=1;

MERGE INTO analytics.facts t USING winners s
ON t.entity=s.entity AND t.record_id=s.record_id
WHEN MATCHED AND (s.source_file<>t.source_file OR s.file_row<>t.file_row)
 THEN UPDATE SET revision=s.revision, status=s.status, event_at=s.event_at,
 ingested_at=s.ingested_at, driver_id=s.driver_id, route_id=s.route_id,
 amount_cents=s.amount_cents, expected_cents=s.expected_cents, slots=s.slots,
 market=s.market, vendor=s.vendor, order_id=s.order_id,
 source_file=s.source_file, file_row=s.file_row
WHEN NOT MATCHED THEN INSERT BY NAME;
