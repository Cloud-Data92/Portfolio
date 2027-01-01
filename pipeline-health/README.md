# Can a balanced batch still be wrong?

On December 12, the Orders load finished six minutes early. Source and target each held 222 rows, and the dollar totals matched to the cent. Comparing record IDs showed five missing orders and five that should not have been there. Row counts and totals alone would have released a bad batch.

[![One tile for each of 112 loads, with the December 12 Orders load on hold and its ten wrong records listed](../docs/assets/pipeline-health.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth)

[Open the live dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth)

The dashboard covers four delivery feeds: orders, slots, webhooks and carrier invoices. It has one tile per load and opens on this one. Click any other tile to see its verdict and the records behind it.

## What it checks

| Check | Fails when |
| --- | --- |
| Freshness | A feed publishes after its deadline |
| Missing, Unexpected | A record ID exists on only one side |
| Value mismatch | IDs match but amounts differ |
| Blank amount | The first receipt has no amount, so it is quarantined |
| Duplicate | The same event is received more than once |
| Late arrival | A record first arrives more than 120 minutes after it happened |

Across 112 loads, 105 met their deadline and 140 of 784 checks failed. The target ended eight rows short, but 19 records were actually wrong. That difference is why the model compares records, not totals.

## How it works

- [`model.sql`](model.sql) builds feeds, daily loads, source events, receipts and target rows, then writes one row per load and rule and one row per failing record.
- [`run.py`](run.py) recalculates every check in plain Python and confirms the workbook's 112 loads and listed records match a fresh build.
- [`pipeline-health.twbx`](pipeline-health.twbx) is the packaged Tableau workbook. It lists up to ten records for each load.

Loads, checks and records are kept at separate levels, so drilling into records never inflates the headline counts.

## Run it

```sh
pip install -r requirements.txt
python run.py
```

The data is synthetic, with faults planted on purpose. It ran locally in DuckDB, not in a production scheduler. The 120-minute rule is strict, and a real threshold would depend on who uses the data.

---

[![Matthew Cicco — Scenario Lab](../docs/assets/mark.svg)](https://matthewcicco.com/) **[Explore the related interactive scenario](https://matthewcicco.com/lab/?case=pipeline)** · [KPI lineage](https://matthewcicco.com/lineage.html#pipeline)

The interactive lab uses a separate shared synthetic ledger. The original project above retains its own data and results.
