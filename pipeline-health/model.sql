-- One run per feed/day. Source keys are globally unique in this fixture.
CREATE TABLE dim_feed AS SELECT * FROM (
    VALUES
        ('Orders', 45, 6), ('Slots', 60, 7), ('Webhooks', 45, 8), ('Invoices', 30, 8)
) t (Feed, Sla, Seed);

CREATE TABLE dim_day AS
SELECT
    DATE '2025-12-01' + i::int AS RunDate,
    i + 1 AS DayNo
FROM range(28) t (i);

CREATE TABLE fact_run AS SELECT
    *,
    RunDate + interval 1 day AS cutoff,
    cutoff + LagMin * interval 1 minute AS published
FROM (
    SELECT
        RunDate,
        Feed,
        left(Feed, 1) || printf('%02d', DayNo) AS RunID,
        Sla - 6 - ((DayNo * 7 + Seed) % 15) +
        CASE
            WHEN Feed = 'Slots' AND DayNo BETWEEN 15 AND 19 THEN 44
            WHEN Feed = 'Invoices' AND DayNo IN (5, 20) THEN 25 ELSE 0
        END AS LagMin
    FROM dim_day CROSS JOIN dim_feed
);

CREATE TABLE fact_source AS
SELECT
    RunID,
    RunID || '-' || printf('%03d', n) AS EventID,
    n,
    100 + ((n * 1711 + DayNo * 373 + Seed) % 30000) AS cents,
    RunDate + ((n * 137) % 1200) * interval 1 minute AS occurred
FROM fact_run JOIN dim_day USING (RunDate) JOIN dim_feed USING (Feed),
    range(1, 261) x (n)
WHERE n <= (CASE Feed
    WHEN 'Slots' THEN 60 WHEN 'Orders' THEN 210
    WHEN 'Invoices' THEN 200 ELSE 160
END) + DayNo % 13;

-- Repeat deliveries have independent receipt IDs. Earliest receipt wins, then ID.
CREATE TABLE fact_receipt AS
SELECT
    RunID,
    EventID,
    EventID || '.1' AS ReceiptID,
    occurred + (CASE
        WHEN (RunID LIKE 'S1%' AND n % 9 = 0) THEN 162
        WHEN n % 107 = 0 THEN 128 ELSE 4 + n % 65
    END) * interval 1 minute AS arrived,
    CASE
        WHEN n = 29 AND RunID IN ('I05', 'I20', 'W21') THEN NULL ELSE cents
    END AS amount
FROM fact_source
UNION ALL
SELECT
    RunID,
    EventID,
    EventID || '.2',
    occurred + interval 95 minute,
    cents
FROM fact_source
WHERE (RunID = 'O12' AND n <= 40) OR (RunID LIKE 'W%' AND n = 4);

CREATE VIEW ranked AS SELECT
    *,
    row_number()
        OVER
        (PARTITION BY RunID, EventID ORDER BY arrived, ReceiptID) AS seq
FROM fact_receipt;

CREATE TABLE fact_target AS
SELECT
    RunID,
    EventID,
    amount + IF(RunID = 'I20' AND n = 7, 500, 0) AS booked
FROM ranked JOIN fact_source USING (RunID, EventID)
WHERE
    seq = 1 AND amount IS NOT NULL AND NOT (RunID IN ('O12', 'S17') AND n <= 5)
UNION ALL SELECT
    RunID,
    'X12-' || printf('%03d', n),
    cents
FROM fact_source
WHERE RunID = 'O12' AND n <= 5;

CREATE VIEW comparison AS
SELECT
    RunID,
    EventID,
    cents,
    booked,
    CASE
        WHEN booked IS NULL THEN 'Missing' WHEN cents IS NULL THEN 'Unexpected'
        WHEN cents <> booked THEN 'Value mismatch'
    END AS Rule
FROM fact_source FULL JOIN fact_target USING (RunID, EventID);

CREATE TABLE dim_rule AS SELECT * FROM (
    VALUES
        ('Freshness'), ('Late arrival'),
        ('Duplicate'),
        ('Blank amount'),
        ('Missing'),
        ('Unexpected'),
        ('Value mismatch')
) t (Rule);

CREATE TABLE fact_exception AS
SELECT
    RunID,
    RunID AS Record,
    'Freshness' AS Rule,
    printf('%d min > %d', LagMin, Sla) AS Evidence
FROM fact_run JOIN dim_feed USING (Feed)
WHERE LagMin > Sla
UNION ALL
SELECT
    RunID,
    EventID,
    'Late arrival',
    printf('%d min > 120', date_diff('minute', occurred, arrived))
FROM ranked
JOIN fact_source USING (RunID, EventID)
WHERE seq = 1 AND arrived > occurred + interval 2 hour
UNION ALL
SELECT
    RunID,
    ReceiptID,
    'Duplicate',
    'Duplicate receipt'
FROM ranked
WHERE seq > 1
UNION ALL
SELECT
    RunID,
    EventID,
    'Blank amount',
    'Quarantined'
FROM ranked
WHERE seq = 1 AND amount IS NULL
UNION ALL SELECT
    RunID,
    EventID,
    Rule,
    coalesce(printf('%.2f', cents / 100), '—') || ' → ' ||
    coalesce(printf('%.2f', booked / 100), '—')
FROM comparison
WHERE Rule IS NOT NULL;

CREATE TABLE fact_check AS
SELECT
    RunID,
    Rule,
    count(Record) AS Hits
FROM fact_run CROSS JOIN dim_rule
LEFT JOIN fact_exception USING (RunID, Rule)
GROUP BY ALL;

CREATE TABLE run_summary AS
WITH rec AS (
    SELECT
        RunID,
        count(cents) AS Src,
        count(booked) AS Tgt,
        countif(Rule IS NOT NULL) AS Breaks,
        sum(booked) - sum(cents) AS GapCents
    FROM comparison
    GROUP BY RunID
),

checks AS (SELECT
    RunID,
    countif(Hits > 0) AS Failed,
    max(IF(Rule = 'Duplicate', Hits, 0)) AS Repeats,
    max(IF(Rule = 'Late arrival', Hits, 0)) AS Late
FROM fact_check
GROUP BY RunID)

SELECT
    *,
    (LagMin <= Sla)::integer AS Met,
    LagMin - Sla AS OverMin
FROM fact_run
JOIN dim_feed USING (Feed)
JOIN rec USING (RunID)
JOIN checks USING (RunID);

-- A separate grain per worksheet family, no join of checks to records.
CREATE VIEW dashboard AS
SELECT
    *,
    strftime(RunDate, '%d') AS DayLabel,
    printf(
        '%02d–%02d Dec',
        1 + 7 * ((day(RunDate) - 1) // 7),
        7 + 7 * ((day(RunDate) - 1) // 7)
    ) AS Week
FROM (
    SELECT
        'Run' AS Kind,
        Feed,
        RunDate,
        RunID,
        Met,
        OverMin,
        Failed,
        Repeats,
        Late,
        Src,
        Tgt,
        Breaks,
        GapCents / 100 AS Gap
    FROM run_summary
    UNION ALL BY NAME
    SELECT
        'Check' AS Kind,
        Feed,
        RunDate,
        RunID,
        Rule,
        (Hits > 0)::int AS Broken,
        Hits
    FROM fact_check JOIN fact_run USING (RunID)
    UNION ALL BY NAME SELECT
        'Detail' AS Kind,
        Feed,
        RunDate,
        RunID,
        Rule,
        Record,
        Evidence,
        strftime(RunDate, '%d') || '  ·  ' || Record AS Trace
    FROM fact_exception JOIN fact_run USING (RunID)
);
