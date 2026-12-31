WITH matched AS (
 SELECT *, CASE WHEN replace(observed,'ALT-','') <> assigned
                THEN w_driver ELSE 0 END AS mismatch
 FROM signals
), scores AS (
 SELECT id, threshold, timing*w_time + repeat*w_repeat
        + burst*w_burst + mismatch AS score FROM matched
)
SELECT id, score, score >= threshold AS issue FROM scores ORDER BY id;
