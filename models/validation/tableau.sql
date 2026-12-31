-- From the repository root
SELECT Channel, year(OrderDate),sum(NetSales),
       sum(GrossProfit)/nullif(sum(NetSales),0)
FROM 'commerce-margin/orders.csv' GROUP BY 1,2;

SELECT Carrier, Zone, sum(OnTime)/count(*) AS on_time
FROM 'delivery-map/deliveries.csv' GROUP BY 1,2;

SELECT * FROM 'pipeline-health/analysis.csv'
WHERE Feed='Orders' AND RunDate='2025-12-12';

SELECT * FROM 'contribution-margin/analysis.csv' WHERE Kind='Bridge';
