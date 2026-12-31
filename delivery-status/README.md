# When the last scan is wrong

A delivery arrives at 16:50. Its earlier dispatch scan doesn't reach the warehouse until 21:00. A report that trusts the last message received shows that delivery as still open.

In this synthetic quarter, that shortcut reports 3,417 open deliveries. Only 606 really are. The other 2,811 were already closed.

![Event trace for one delivery](../docs/assets/delivery-status.png)

## The fix

[`delivery_outcomes.sql`](delivery_outcomes.sql) removes repeated messages, then ranks scans by when they happened:

```sql
QUALIFY ROW_NUMBER() OVER (
  PARTITION BY delivery_id
  ORDER BY occurred_at DESC, ingested_at DESC, event_id DESC
) = 1
```

| Stage | One row per | Rows |
| --- | --- | ---: |
| Raw messages | Message received | 163,715 |
| Events | Unique scan | 161,394 |
| Delivery fact | Delivery | 54,000 |

## Run it

```sh
pip install -r requirements.txt
python verify.py
```

This translates the BigQuery SQL to DuckDB, runs its eight assertions and checks all 54,000 outcomes with separate Python logic. Results are in [`evidence/`](evidence/).

The SQL has not been run in BigQuery, so cost and speed are unmeasured. It assumes one final scan per delivery. Redelivery attempts would need their own rule.

---

[![Matthew Cicco — Scenario Lab](../docs/assets/mark.svg)](https://cloud-data92.github.io/Portfolio/) **[Explore the related interactive scenario](https://cloud-data92.github.io/Portfolio/lab/?case=webhook)** · [KPI lineage](https://cloud-data92.github.io/Portfolio/lineage.html#webhook)

The interactive lab uses a separate shared synthetic ledger. The original project above retains its own data and results.
