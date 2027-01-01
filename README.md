# Data systems and analytics

[Portfolio](https://cloud-data92.github.io/Portfolio/) · [Scenario Lab](https://cloud-data92.github.io/Portfolio/#lab) · [Tableau dashboards](https://cloud-data92.github.io/Portfolio/#archive) · [Independent projects](https://cloud-data92.github.io/Portfolio/#projects) · [LinkedIn](https://www.linkedin.com/in/matthew-cicco/)

## Architecture and data contracts

- **Batch analytics.** Python builds a seeded synthetic ledger. JavaScript models and DuckDB queries use the same records. The comparison pairs events by transport trace, then tests IDs and amounts in cents. Timestamps are UTC.
- **Warehouse.** [Batch generation](warehouse/batches.py) feeds raw receipts, staging and facts. [Recovery tests](tests/test_load.py) verify rollback, retry and idempotent replay.
- **Offline systems.** Each browser replay derives its state from a prefix of fixed synthetic observations. The [SQLite integration replay](scripts/events.py) separately tests persistence across restarts. No live feeds or outbound notifications.

| Explore | Reproduce |
| --- | --- |
| [Aircraft, PolyBot and public news](https://cloud-data92.github.io/Portfolio/#project-demos) | [Replay models](docs/replays.js) · [State tests](tests/systems.test.mjs) |
| [Six analytics scenarios](https://cloud-data92.github.io/Portfolio/#lab) and [transaction triage](https://cloud-data92.github.io/Portfolio/lab/triage.html) | [Scenario guide](SCENARIOS.md) · [DuckDB models](models/scenarios/) · [Checks](models/validation/) |
| [Warehouse recovery](https://cloud-data92.github.io/Portfolio/lab/?case=warehouse) and [metric lineage](https://cloud-data92.github.io/Portfolio/lineage.html) | [Runbook](warehouse/README.md) · [Load tests](tests/test_load.py) |
| [Event pipelines and cloud operations](https://cloud-data92.github.io/Portfolio/lab/events.html) | [SQLite replay](scripts/events.py) · [Restart tests](tests/test_events.py) |

## Run locally

Use Python 3.12+, Node 22+ and Make. No frontend install or credentials. From this folder on macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
make build
make preview
```

Open [the preview](http://127.0.0.1:8742/). For just the three browser models, run `node --test tests/systems.test.mjs`. For the analytics examples, `make build` regenerates fixtures and checks results against the committed evidence.

DuckDB is the local default. Snowflake and dbt are personal projects. Snowflake and BigQuery execution remain unverified.

## Tableau Public

[Pipeline health](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth) · [Contribution margin](https://public.tableau.com/app/profile/matthew.cicco/viz/Contributionmargin_17986000727950/Contributionmargin) · [Commerce margin](https://public.tableau.com/app/profile/matthew.cicco/viz/E-commerceperformance_17985954725420/E-commerceperformance) · [Delivery dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Last-miledelivery) · [map](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Communityheatmap)

## Source files

[Pipeline](pipeline-health/) · [Delivery status](delivery-status/) · [Contribution](contribution-margin/) · [Commerce](commerce-margin/) · [Trade log](trade-log/) · [Delivery map](delivery-map/)

## Hosting

GitHub Pages publishes only `docs/` after validation on `main`. The [technical index migration plan](TECHNICAL-INDEX.md) preserves existing URLs. The [optional contact backend](worker/README.md) stays outside the published directory. The public form creates drafts only.

The [civilian replay basemap](docs/assets/new-england.svg) uses [Natural Earth public-domain data](https://www.naturalearthdata.com/about/terms-of-use/) at 1:10m. Land, roads, urban areas and state boundaries are clipped to southern New England and projected locally. All routes and observations are fictional screen-space fixtures.
