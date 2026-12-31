WITH orders AS (
 SELECT *,gross-discount-refund AS net FROM sales
)
SELECT id,net,net-cost-freight-fulfillment-acquisition AS contribution
FROM orders ORDER BY id;
