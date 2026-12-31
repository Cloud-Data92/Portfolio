[![Matthew Cicco — Data modeling, BI and systems integration](docs/assets/github-banner.png)](https://cloud-data92.github.io/Portfolio/)

[Portfolio](https://cloud-data92.github.io/Portfolio/) · [Scenario Lab](https://cloud-data92.github.io/Portfolio/#lab) · [Tableau dashboards](https://cloud-data92.github.io/Portfolio/#archive) · [Services](https://cloud-data92.github.io/Portfolio/#services) · [LinkedIn](https://www.linkedin.com/in/matthew-cicco/)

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

### Run locally

Use Python 3.12+, Node 22+ and Make. No frontend install or credentials. From this folder on macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
make build
make preview
```

Open [the local preview](http://127.0.0.1:8742/) or [warehouse replay](http://127.0.0.1:8742/lab/?case=warehouse). Only Python is needed to preview the checked-in site. GitHub Pages serves docs directly. Run `make generate` to rebuild the ledger, paired CSV/Parquet batches and database or `make test` to compare the models. The build checks tracked evidence for drift. For an isolated larger run use:

```sh
mkdir -p build
python scripts/generate.py --scale 10 --output build/large.json
python -c "from pathlib import Path as P; from warehouse.batches import build; from warehouse.run import exercise; import duckdb; root=P('build/large'); print(exercise(duckdb.connect(),build(root,P('build/large.json')),root))"
```

Download scenario inputs as CSV. Register the CSVs in DuckDB using the lowercase button names. Local scenario models live in `models/scenarios` and sample verification queries in `models/validation`. The browser shows business rules and outcomes. It never loads query files. CSV times are UTC and monetary inputs are cents. Local tests compare the queries with the JavaScript models using the same synthetic inputs. Snowflake SQL is an unexecuted personal project. BigQuery execution is unverified. dbt and DuckDB here are personal projects.

## [Professional experience](https://cloud-data92.github.io/Portfolio/about.html)

I build reporting and trace discrepancies across operational systems. One audit uncovered a six-month carrier billing issue that led to approximately $500K in one-time recovery.

In nearly seven years at a national retailer, I worked across:

- **Analytics and data modeling:** SQL models, dashboards and automated reporting for a network handling 20+ million deliveries a year
- **System integrations:** requirements, webhook data design, source validation and platform configuration
- **Carrier management support:** performance reporting, pilot analysis, invoice audits and billing discrepancies
- **Capacity planning:** a nationwide approach built from historical demand and market coverage data

[Portfolio site](https://cloud-data92.github.io/Portfolio/) · [Tableau dashboards](https://cloud-data92.github.io/Portfolio/#archive) · [LinkedIn](https://www.linkedin.com/in/matthew-cicco/) · [Services on Contra](https://contra.com/matthew_cicco_mxlifhdf)

## [Event Pipelines & Cloud Operations](https://cloud-data92.github.io/Portfolio/lab/events.html)

I deployed a personal Python event service to AWS EC2 on Ubuntu and checked API health after restarts. In this separate offline demo, follow fictional API and RSS bulletins through normalization, SQLite persistence and dry-run alert routing.

Run `python3 scripts/events.py` to rebuild the [recorded traces](docs/lab/events.json). Each cooldown setting starts with an empty SQLite file. Twelve receipts produce nine stored events, two duplicate IDs and one missing ID. Reopening the file and replaying adds zero rows and generates zero previews. [Replay tests](tests/test_events.py) check feed normalization, cooldown counts and restart behavior.

## Live dashboards and project studies

[![Tableau dashboard with one tile per data load and the wrong records in the selected load](docs/assets/pipeline-health.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth)

| Project | Question | Built with |
| --- | --- | --- |
| [Pipeline health](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth) | Can a balanced batch still be wrong? | SQL, Python, Tableau |
| [Delivery status](https://cloud-data92.github.io/Portfolio/lab/?case=webhook) | What happens when the last scan is wrong? | BigQuery SQL, Python |
| [Contribution margin](https://public.tableau.com/app/profile/matthew.cicco/viz/Contributionmargin_17986000727950/Contributionmargin) | Which growth paid for itself? | dbt, SQL, Python, Tableau |
| [Commerce margin](https://public.tableau.com/app/profile/matthew.cicco/viz/E-commerceperformance_17985954725420/E-commerceperformance) | Sales grew 14.43%. What did it cost in margin? | Tableau, SQL, Python |
| [Trade log and market data bot](https://cloud-data92.github.io/Portfolio/#trade-log) | Can a trading bot's log be trusted? | BigQuery SQL, Python |
| [Delivery dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Last-miledelivery) and [map](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Communityheatmap) | Which carrier and area should we check first? | Tableau |

[Original source files](#source-files)

These are independent projects using synthetic data. They contain no employer or client code or records. The SQL runs locally in DuckDB, including the BigQuery examples, which have not been run in BigQuery.

## Source files

[Pipeline](pipeline-health/) · [Delivery status](delivery-status/) · [Contribution](contribution-margin/) · [Commerce](commerce-margin/) · [Trade log](trade-log/) · [Delivery map](delivery-map/)

## Static hosting

GitHub Pages serves `docs/` under `/Portfolio/`. For a Cloudflare Pages build, run `make cloudflare` from the repository root and use `build/cloudflare` as the output directory. This copies only static assets and creates a ZIP for local inspection. No warehouse, credentials, server functions or cloud account are needed for the build. Set `SITE_ORIGIN` to the HTTPS origin of the custom domain only after the domain is active. Otherwise Cloudflare preview builds use `CF_PAGES_URL` for social images. The GitHub Pages portfolio link remains independent.
