# Matthew Cicco

**Data Analytics | BigQuery SQL | Data Modeling | Tableau | System Integrations**

## Scenario Lab

Start with [the batch investigation](docs/lab/pipeline.js), [webhook precedence](docs/lab/webhook.js) or [capacity allocation](docs/lab/capacity.js). Explore risk triage, billing and contribution in the same interface. All use one synthetic ledger. The [warehouse runbook](warehouse/README.md) follows five feeds through a failed load, retry and replay. The [lineage guide](docs/lineage.html) connects metrics to source keys.

### Run locally

Use Python 3.12+, Node 22+ and Make. No frontend install or credentials. From this folder on macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
make build
make preview
```

Open [the portfolio](http://127.0.0.1:8742/) or [warehouse replay](http://127.0.0.1:8742/lab/?case=warehouse). Only Python is needed to preview the checked-in site. GitHub Pages serves docs directly. Run `make generate` to rebuild the ledger, paired CSV/Parquet batches and database or `make test` to compare the models. The build checks tracked evidence for drift. For an isolated larger run use:

```sh
mkdir -p build
python scripts/generate.py --scale 10 --output build/large.json
python -c "from pathlib import Path as P; from warehouse.batches import build; from warehouse.run import exercise; import duckdb; root=P('build/large'); print(exercise(duckdb.connect(),build(root,P('build/large.json')),root))"
```

Download scenario inputs as CSV. Register each with DuckDB using its button name in lowercase, for example `CREATE VIEW manifest AS FROM read_csv_auto('synthetic-pipeline-manifest.csv');` and similarly for packets. Run the corresponding query in docs/lab/sql. CSV times are UTC and monetary inputs are cents. Local tests compare the queries with the JavaScript models using the same synthetic inputs. Snowflake SQL is an unexecuted personal project. BigQuery execution is unverified. dbt and DuckDB here are personal projects.

## Professional experience

I enjoy solving complex data and systems problems, tracing issues across upstream and downstream processes, and figuring out why numbers don't match.

In nearly seven years at a national retailer, I worked across:

- **Analytics and data modeling:** SQL models, dashboards and automated reporting for a network handling 20+ million deliveries a year
- **System integrations:** requirements, webhook data design, source validation and platform configuration
- **Carrier management support:** performance reporting, pilot analysis, invoice audits and billing discrepancies
- **Capacity planning:** a nationwide approach built from historical demand and market coverage data

[Portfolio site](https://cloud-data92.github.io/Portfolio/) · [Tableau Public](https://public.tableau.com/app/profile/matthew.cicco/vizzes) · [LinkedIn](https://www.linkedin.com/in/matthew-cicco/) · [Services on Contra](https://contra.com/matthew_cicco_mxlifhdf)

[![Tableau dashboard with one tile per data load and the wrong records in the selected load](docs/assets/pipeline-health.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth)

| Project | Question | Built with |
| --- | --- | --- |
| [Pipeline health](pipeline-health/) | Can a balanced batch still be wrong? | SQL, Python, Tableau |
| [Delivery status](delivery-status/) | What happens when the last scan is wrong? | BigQuery SQL, Python |
| [Contribution margin](contribution-margin/) | Which growth paid for itself? | dbt, SQL, Python, Tableau |
| [Commerce margin](commerce-margin/) | Sales grew 14.43%. What did it cost in margin? | Tableau, SQL, Python |
| [Trade log and market data bot](trade-log/) | Can a trading bot's log be trusted? | BigQuery SQL, Python |
| [Delivery map](delivery-map/) | Which carrier and area should we check first? | Tableau |

These are independent projects using synthetic data. They contain no employer or client code or records. The SQL runs locally in DuckDB, including the BigQuery examples, which have not been run in BigQuery.
