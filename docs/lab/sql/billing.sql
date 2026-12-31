WITH rated AS (
 SELECT j.id, j.tol, c.base + j.miles*25 + j.zone AS expected
 FROM jobs j JOIN cards c ON j.vendor=c.vendor AND j.effective>=c.effective
 QUALIFY row_number() OVER (PARTITION BY j.id ORDER BY c.effective DESC)=1
), missing AS (
 SELECT id FROM jobs ANTI JOIN lines USING(id)
), invoices AS (
 SELECT id, sum(amount) AS billed FROM lines GROUP BY id
)
SELECT r.id, expected, coalesce(i.billed,0) AS billed,
       coalesce(i.billed,0)-expected AS variance,
       m.id IS NOT NULL OR abs(coalesce(i.billed,0)-expected)>tol AS issue
FROM rated r LEFT JOIN invoices i ON r.id=i.id
LEFT JOIN missing m ON r.id=m.id ORDER BY r.id;
