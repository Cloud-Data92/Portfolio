WITH weekday AS (
  SELECT id, avg(orders) AS typical,
         round(avg(orders) FILTER (WHERE week < 4)) AS backtest
  FROM history GROUP BY id
), supply AS (
  SELECT *, round(typical * (100 + uplift) / 100) AS forecast,
         floor(core * 95 * 97 / 10000) AS regular,
         CASE WHEN distance <= radius THEN floor(flex * 82 * 94 / 10000)
              ELSE 0 END AS reserve
  FROM plan JOIN weekday USING (id)
), allocation AS (
  SELECT *, regular + reserve AS available,
         least(forecast, regular + reserve) AS completed
  FROM supply
)
SELECT id, forecast, available, backtest,
       greatest(0, ceil(forecast * target / 100) - available) AS gap,
       800 * least(regular, completed)
         + 1200 * greatest(0, completed - regular) AS cost
FROM allocation ORDER BY id;
