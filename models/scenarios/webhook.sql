WITH first_copy AS (
  SELECT * FROM receipts
  QUALIFY row_number() OVER (
    PARTITION BY id, sender, event_id ORDER BY received
  ) = 1
), ranked AS (
  SELECT o.id, r.state AS canonical,
         count(*) FILTER (WHERE code = 'PACKED')
           OVER (PARTITION BY o.id) > 0 AS matched,
         max(CASE WHEN reason IN ('NO_SHOW','NS') THEN 1 ELSE 0 END)
           OVER (PARTITION BY o.id) AS no_show
  FROM orders o LEFT JOIN first_copy r USING (id)
  QUALIFY row_number() OVER (
    PARTITION BY o.id
    ORDER BY CASE WHEN o.rule = 'Terminal first' THEN priority END DESC,
             happened DESC, event_id
  ) = 1
)
SELECT * FROM ranked ORDER BY id;
