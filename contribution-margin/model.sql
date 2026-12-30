-- Monetary inputs are USD. Cast through decimal, then retain cents through aggregation.
CREATE TABLE src AS SELECT
    OrderID,
    OrderDate,
    Channel,
    Product,
    Category,
    Units::int AS Units,
    Returned::int AS Returned,
    (GrossSales::decimal(13, 2) * 100)::bigint AS gross,
    (Discount::decimal(13, 2) * 100)::bigint AS promo,
    (Refund::decimal(13, 2) * 100)::bigint AS refunds,
    (NetSales::decimal(13, 2) * 100)::bigint AS net,
    (Cost::decimal(13, 2) * 100)::bigint AS cogs,
    (GrossProfit::decimal(13, 2) * 100)::bigint AS gp,
    -- Deterministic pseudo-buyers, independent of order timing.
    1 + md5_number_lower(OrderID) % 11501 AS Buyer
FROM
    read_csv(
        '../commerce-margin/orders.csv',
        all_varchar = true,
        types = { 'OrderDate': 'DATE' }
    );

CREATE TABLE dim_day AS SELECT DISTINCT
    OrderDate,
    year(OrderDate) AS Yr,
    quarter(OrderDate) AS Qtr,
    date_trunc('quarter', OrderDate) AS QStart
FROM src;

CREATE TABLE dim_product AS SELECT DISTINCT
    Product,
    Category
FROM src;

CREATE TABLE dim_buyer AS
SELECT
    Buyer,
    min(QStart) AS Cohort
FROM src
JOIN dim_day USING (OrderDate)
GROUP BY Buyer;

CREATE TABLE dim_channel AS SELECT * FROM (
    VALUES
        ('App', 220, 220, 395),
        ('Web', 290, 290, 475),
        ('Marketplace', 1150, 1550, 595)
) t (Channel, Bps24, Bps25, BaseCents);

CREATE TABLE fact_order AS
WITH costs AS (SELECT
    OrderID,
    OrderDate,
    Product,
    Buyer,
    Channel,
    Units,
    Returned,
    gross,
    promo,
    refunds,
    net,
    cogs,
    gp,
    (net * IF(year(OrderDate) = 2024, Bps24, Bps25) + 5000) // 10000 AS fees,
    BaseCents + 95 * (Units - 1) + 450 * Returned AS shipping
FROM src JOIN dim_channel USING (Channel))

SELECT
    *,
    gp - fees - shipping AS cm
FROM costs;

CREATE VIEW enriched AS SELECT
    *,
    date_diff('quarter', Cohort, QStart) AS Age
FROM fact_order
JOIN dim_day USING (OrderDate)
JOIN dim_product USING (Product)
JOIN dim_buyer USING (Buyer);

CREATE TABLE q4 AS
SELECT
    Category,
    Product,
    Channel,
    sum(IF(Yr = 2025, net, 0)) AS Sales25,
    sum(IF(Yr = 2024, net, 0)) AS Sales24,
    sum(IF(Yr = 2025, cm, 0)) AS CM25,
    sum(IF(Yr = 2024, cm, 0)) AS CM24,
    sum(gross * sign) AS VolumePrice,
    -sum(promo * sign) AS Discounts,
    -sum(refunds * sign) AS Returns,
    -sum(cogs * sign) AS Goods,
    -sum(shipping * sign) AS Fulfillment,
    -sum(fees * sign) AS Commission
FROM (SELECT
    *,
    IF(Yr = 2025, 1, -1) AS sign
FROM enriched
WHERE Qtr = 4)
GROUP BY ALL;

CREATE TABLE bridge AS
WITH steps AS (SELECT
    Category,
    unnest([
        '01   Q4 2024', '02   Gross sales', '03   Discounts',
        '04   Refunds',
        '05   Product cost',
        '06   Fulfillment',
        '07   Fees',
        '08   Q4 2025'
    ]) AS Step,
    unnest([
        sum(CM24), sum(VolumePrice), sum(Discounts), sum(Returns), sum(Goods),
        sum(Fulfillment), sum(Commission), sum(CM25)
    ]) AS Impact
FROM q4
GROUP BY Category)

SELECT
    *,
    CASE
        WHEN left(Step, 2) IN ('01', '08') THEN 0 ELSE
            sum(Impact)
                OVER (
                    PARTITION BY Category
                    ORDER BY
                        Step
                    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
                )
    END AS Starting
FROM steps;

-- A fixed acquisition denominator includes buyers who never return.
CREATE TABLE retention AS
WITH sizes AS (
    SELECT
        Cohort,
        count(*) AS Buyers
    FROM dim_buyer
    WHERE year(Cohort) = 2024
    GROUP BY Cohort
),

spine AS (
    SELECT DISTINCT
        Cohort,
        Buyers,
        Category,
        Age
    FROM sizes CROSS JOIN dim_product CROSS JOIN range(4) t (Age)
),

dollars AS (
    SELECT
        Cohort,
        Age,
        Category,
        sum(cm) AS earned
    FROM enriched
    GROUP BY ALL
)

SELECT
    *,
    sum(coalesce(earned, 0))
        OVER (PARTITION BY Cohort, Category ORDER BY Age)
        AS RunningCM
FROM spine LEFT JOIN dollars USING (Cohort, Age, Category);

CREATE VIEW dashboard AS
SELECT
    'Sales' AS Kind,
    Category,
    Channel,
    Product,
    Sales25 / 100 AS Sales,
    Sales24 / 100 AS PriorSales,
    CM25 / 100 AS Contribution,
    CM24 / 100 AS PriorCM,
    (CM25 - CM24) / 100 AS Movement
FROM q4
UNION ALL BY NAME SELECT
    'Mix' AS Kind,
    Category,
    Channel,
    sum(Sales25) / 100 AS Sales,
    sum(sum(Sales25)) OVER (PARTITION BY Category) / 100 AS Pool,
    sum(CM25) / 100 AS Contribution,
    sum(CM25 - CM24) / 100 AS Movement
FROM q4
GROUP BY Category, Channel
UNION ALL BY NAME
SELECT
    'Bridge' AS Kind,
    Category,
    Step,
    Starting / 100 AS Anchor,
    Impact / 100 AS Impact
FROM bridge
UNION ALL BY NAME SELECT
    'Cohort' AS Kind,
    Category,
    'Q' || quarter(Cohort) AS Vintage,
    'Q+' || Age AS Period,
    RunningCM / 100 AS Cumulative,
    Buyers
FROM retention;
