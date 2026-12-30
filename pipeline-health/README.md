# Can a balanced batch still be wrong?

On December 12, the Orders load finished six minutes early. Source and target each held 222 rows, and the dollar totals matched to the cent. Comparing record IDs showed five missing orders and five that should not have been there. Row counts and totals alone would have released a bad batch.

[![Pipeline health dashboard in Tableau](../docs/assets/pipeline-health.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth)

[Open the live dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth)

## What it checks

| Check | Fails when |
| --- | --- |
| Freshness | A feed publishes after its deadline |
| Missing, Unexpected | A record ID exists on only one side |
| Value mismatch | IDs match but amounts differ |
| Null amount | The first receipt has no amount, so it is quarantined |
| Replay | The same event is received more than once |
| Late arrival | A record first arrives more than 120 minutes after it happened |

Across 112 loads, 105 met their deadline and 140 of 784 checks failed. The target ended eight rows short, but 19 records were actually wrong. That difference is why the model compares records, not totals.

## How it works

- [`model.sql`](model.sql) builds feeds, daily loads, source events, receipts and target rows, then writes one row per load and rule and one row per failing record.
- [`run.py`](run.py) recalculates every check in plain Python and confirms the workbook's data matches a fresh build.
- [`pipeline-health.twbx`](pipeline-health.twbx) is the packaged Tableau workbook. Select a day or a rule to see the records behind it.

Loads, checks and records are kept at separate levels, so drilling into records never inflates the headline counts.

## Run it

```sh
pip install -r requirements.txt
python run.py
```

The data is synthetic, with faults planted on purpose. It ran locally in DuckDB, not in a production scheduler. The 120-minute rule is strict, and a real threshold would depend on who uses the data.
