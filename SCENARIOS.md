# Scenario Lab

I built these independent investigations around a single synthetic order ledger. Change a rule, inspect a record and trace the result to its source.

| Investigation | What to try |
| --- | --- |
| [Pipeline reliability](https://cloud-data92.github.io/Portfolio/lab/?case=pipeline) | Start with 216 rows on both sides. Find the 12 missing IDs and their replacements. |
| [Webhook integration](https://cloud-data92.github.io/Portfolio/lab/?case=webhook) | Replay an out-of-order update and compare the status by event time and arrival time. |
| [Capacity planning](https://cloud-data92.github.io/Portfolio/lab/?case=capacity) | Change available capacity and see where demand exceeds supply. |
| [Risk signals](https://cloud-data92.github.io/Portfolio/lab/?case=risk) | Change the risk threshold and compare the size and precision of the review queue. |
| [Billing reconciliation](https://cloud-data92.github.io/Portfolio/lab/?case=billing) | Freeze an old rate card and inspect the new exceptions. |
| [Contribution margin](https://cloud-data92.github.io/Portfolio/lab/?case=commerce) | Compare paid acquisition costs with net contribution by product. |

[Transaction triage](https://cloud-data92.github.io/Portfolio/lab/triage.html) is a companion to Risk signals. Move the review threshold and compare repeated attempts with duplicate receipts. Six illustrative transactions use the shared ledger’s first six seeds for baseline amounts. Missing IDs go to data repair. The scoring examples have no verified fraud labels. [Scoring logic](docs/lab/triage-model.js) · [Tests](tests/triage.test.mjs)

## [Replay a failed warehouse load](https://cloud-data92.github.io/Portfolio/lab/?case=warehouse)

A late batch fails after the event merge. Follow the rollback, retry and second replay. Delivery totals recover while the fact count stays stable on replay.

[![Recorded DuckDB replay with 5,438 delivered orders and 33,025 unique facts](docs/assets/warehouse-corrected.png)](https://cloud-data92.github.io/Portfolio/lab/?case=warehouse)

[Warehouse runbook](warehouse/README.md) · [Metric lineage](https://cloud-data92.github.io/Portfolio/lineage.html) · [Local models](models/scenarios/) · [Tests](tests/)

## Larger local datasets

Follow the [setup instructions](README.md#run-locally) first.

Run `make generate` to rebuild the ledger, paired CSV/Parquet batches and database or `make test` to compare the models. The build checks tracked evidence for drift. For a larger run, use a separate output folder.

```sh
mkdir -p build
python scripts/generate.py --scale 10 --output build/large.json
python -c "from pathlib import Path as P; from warehouse.batches import build; from warehouse.run import exercise; import duckdb; root=P('build/large'); print(exercise(duckdb.connect(),build(root,P('build/large.json')),root))"
```

Download scenario inputs as CSV. Register the CSVs in DuckDB using the lowercase button names. Local scenario models live in `models/scenarios` and sample verification queries in `models/validation`. The browser shows business rules and outcomes. It never loads query files. CSV times are UTC and monetary inputs are cents. Local tests compare the queries with the JavaScript models using the same synthetic inputs. Snowflake SQL is an unexecuted personal project. BigQuery execution is unverified. dbt and DuckDB here are personal projects.

## [Event Pipelines & Cloud Operations](https://cloud-data92.github.io/Portfolio/lab/events.html)

I deployed a personal Python event service to AWS EC2 on Ubuntu and checked API health after restarts. In this separate offline demo, follow fictional API and RSS bulletins through normalization, SQLite persistence and dry-run alert routing.

Run `python3 scripts/events.py` to rebuild the [recorded traces](docs/lab/events.json). Each cooldown setting starts with an empty SQLite file. Twelve receipts produce nine stored events, two duplicate IDs and one missing ID. Reopening the file and replaying adds zero rows and generates zero previews. [Replay tests](tests/test_events.py) check feed normalization, cooldown counts and restart behavior.
