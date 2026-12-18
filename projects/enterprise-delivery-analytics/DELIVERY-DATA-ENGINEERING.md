# From delivery events to a scorecard people can use

## What I did at work

I built and maintained BigQuery SQL and Tableau reporting for last-mile delivery at The Home Depot. One workflow flagged skipped deliveries sooner so operations could investigate during the day instead of waiting for a next-day report. I also worked on a car-and-van delivery rollout, where I helped validate deliveries against another system and worked on keeping a delivery traceable when its assigned mode changed.

Two questions drove a lot of that work: **What does one row represent?** And **when are these numbers ready to use?** Joining at the wrong level can count a delivery twice. A missed refresh can make an accurate metric too old to act on.

## How the public examples show that work

These are synthetic examples with invented schemas. They're not exports or reproductions of an employer's pipeline.

| Problem | What to look at |
|---|---|
| Keep one outcome per delivery when events arrive late or out of order | [Status SQL](sql/11_terminal_outcome_precedence.sql) compares an explicit outcome rule with taking the last event received. |
| Tell an operational miss from a feed delay | [Carrier readout](CARRIER-EXCEPTION-READOUT.md) compares event time with receipt time and explains who should investigate each exception. |
| Rerun a load without duplicating rows | [Incremental MERGE sample](sql/10_incremental_merge_architecture.sql) separates the receipt watermark from the source update timestamp. The [local test](runnable/test_delivery.py) checks a backfilled correction, an equal-timestamp tie, and a duplicate run. |
| Give Tableau a useful dataset, not a second place to define metrics | [Tableau design note](TABLEAU.md) shows why KPI summaries and order-level detail can have different refresh needs. |

My production examples here are in BigQuery, SQL Server, and Tableau. I used DuckDB to test the public SQL locally after translation. The MERGE is a design sample tested against a fixture, not a claim that this public pipeline ran in a production warehouse.
