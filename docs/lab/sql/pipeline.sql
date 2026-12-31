-- UTC batch. Reprocess the selected date with a replace-by-key write.
-- Rank before publishing so rerunning an identical slice is idempotent.
WITH typed AS (
  SELECT *, timezone('UTC', arrival::TIMESTAMPTZ) AS received_utc
  FROM packets
), accepted AS (
  SELECT * FROM typed
  WHERE key IS NOT NULL AND version = 1
    AND arrival <= cutoff AND event_at <= arrival
  QUALIFY row_number() OVER (
    PARTITION BY key ORDER BY received_utc, trace
  ) = 1
), target AS (
  SELECT key FROM accepted WHERE layer = 'Curated'
  UNION
  SELECT key FROM typed WHERE layer = 'Staging' AND key IS NOT NULL
), missing AS (
  SELECT id, 'Missing' AS reason FROM manifest m
  ANTI JOIN target t ON m.id = t.key
), extra AS (
  SELECT key AS id, 'Unexpected' AS reason FROM target t
  ANTI JOIN manifest m ON m.id = t.key
)
SELECT * FROM missing UNION ALL SELECT * FROM extra ORDER BY id;
