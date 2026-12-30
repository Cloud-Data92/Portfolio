-- DuckDB. run.py loads orders.csv into raw_orders before this script.
-- Currency stays in exact cents at the row and aggregate level.
CREATE TEMP VIEW staged AS
SELECT OrderID AS order_id, OrderDate::DATE AS order_date, Region AS region,
       Channel AS channel, Category AS category, Product AS product,
       Units::INTEGER AS units, Returned::INTEGER AS returned,
       GrossSales::DECIMAL(16,2) AS gross, Discount::DECIMAL(16,2) AS discount,
       Refund::DECIMAL(16,2) AS refund, Cost::DECIMAL(16,2) AS cost,
       NetSales::DECIMAL(16,2) AS reported_sales, GrossProfit::DECIMAL(16,2) AS reported_profit
FROM raw_orders;

-- Reject every affected row if an ID repeats or a product maps to multiple categories.
CREATE TEMP TABLE inspected AS
WITH marked AS (
  SELECT *, count(*) OVER (PARTITION BY order_id) AS copies,
         count(DISTINCT category) OVER (PARTITION BY product) AS category_count,
         gross - discount - refund AS sales
  FROM staged
)
SELECT *, CASE
    WHEN order_id IS NULL OR order_date IS NULL OR product IS NULL OR category IS NULL
         OR channel IS NULL OR region IS NULL OR units IS NULL OR returned IS NULL
         OR sales IS NULL OR reported_sales IS NULL OR reported_profit IS NULL OR cost IS NULL
         THEN 'missing value'
    WHEN copies <> 1 THEN 'duplicate order'
    WHEN category_count <> 1 THEN 'ambiguous product'
    WHEN units <= 0 OR returned NOT IN (0,1) OR least(gross,discount,refund,cost,sales) < 0
         THEN 'out of range'
    WHEN (returned = 1 AND (sales <> 0 OR cost <> 0)) OR (returned = 0 AND refund <> 0)
         THEN 'return mismatch'
    WHEN reported_sales <> sales OR reported_profit <> sales - cost THEN 'receipt mismatch'
  END AS issue
FROM marked;

CREATE TEMP TABLE dim_product AS
SELECT row_number() OVER (ORDER BY product) AS product_id, product, category
FROM (SELECT DISTINCT product, category FROM inspected WHERE issue IS NULL);
CREATE TEMP TABLE dim_date AS
SELECT DISTINCT order_date, date_trunc('month', order_date)::DATE AS month_start,
       year(order_date) AS sales_year, quarter(order_date) AS sales_quarter
FROM inspected WHERE issue IS NULL;
CREATE TEMP TABLE fact_order AS
SELECT order_id, order_date, product_id, region, channel, units, returned,
       gross, discount, refund, sales, cost, sales - cost AS profit
FROM inspected JOIN dim_product USING(product, category)
WHERE issue IS NULL;

-- Additive inputs at the selected reporting grain. Recompute ratios after grouping.
CREATE TEMP TABLE monthly AS
SELECT month_start, region, channel, category, count(*) AS orders,
       sum(returned) AS returns, sum(gross) AS gross_usd, sum(discount) AS discount_usd,
       sum(refund) AS refund_usd, sum(sales) AS net_usd, sum(profit) AS profit_usd
FROM fact_order JOIN dim_product USING(product_id) JOIN dim_date USING(order_date)
GROUP BY ALL;
CREATE TEMP VIEW annual AS
SELECT year(month_start) AS sales_year, sum(orders) AS orders, sum(net_usd) AS net_usd,
       sum(profit_usd) AS profit_usd, round(sum(net_usd)/nullif(sum(orders),0),2) AS aov,
       round(100*sum(profit_usd)/nullif(sum(net_usd),0),2) AS margin_pct
FROM monthly GROUP BY 1;
