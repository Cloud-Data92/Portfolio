# 🚚 Enterprise Delivery Analytics — SQL & Systems Case Studies

**Last-mile delivery at enterprise scale: routing, capacity, geospatial serviceability, KPI reporting, and the reliability of the analytics layer behind them.**

Last-mile delivery is a rich source of genuinely hard data problems: the data is high-volume and late-arriving, several systems disagree about the same order, capacity is a hard physical constraint, and the output drives decisions that move trucks. My professional background is in exactly this domain — building the analytics layer for a national retail delivery network, where reporting I owned reached 200+ field and leadership users and my capacity logic fed downstream planning systems.

The runnable examples use an invented delivery-event feed. The additional BigQuery and T-SQL files are design samples, not a deployed warehouse.

> **What this is:** original SQL written for this repository, against schemas invented for it, demonstrating industry-standard techniques on well-known categories of logistics problem. It is **not** any employer's code — no production query, schema, configuration, or data has been copied here, and no internal identifiers, thresholds, or program names appear. Every number shown is synthetic and produced by the scripts committed alongside. See [NOTICE.md](../../NOTICE.md) for the full provenance statement.

---

## Start here

- [When the latest delivery status is wrong](sql/11_terminal_outcome_precedence.sql): compare a one-outcome-per-delivery rule with blindly taking the latest webhook. [See the comparison](runnable/outputs/11_terminal_outcome_precedence__q2.csv).
- [What the carrier reported vs. when it arrived](sql/12_event_vs_ingestion_latency.sql): separate service performance from a late feed. [See the KPI comparison](runnable/outputs/12_event_vs_ingestion_latency__q3.csv) and [sample carrier exception readout](CARRIER-EXCEPTION-READOUT.md).
- [Pickup dwell time](sql/13_pickup_dwell_time_windows.sql): measure the first unambiguous pickup visit and show how much of the sample cannot be measured.

## Other SQL design examples

- **Capacity and schedules:** [route hours](sql/01_route_hours_utilization.sql), [weekly slots](sql/02_slot_utilization_weekly_pivot.sql), [delivery windows](sql/06_delivery_window_normalization.sql), [pallet demand](sql/07_pallet_slot_capacity_model.sql).
- **Geography:** [find and rank eligible locations](sql/03_geospatial_store_serviceability.sql).
- **Reporting and pipelines:** [attempt rollup](sql/04_customer_order_attempt_rollup.sql), [route-alert state](sql/05_latest_route_alert_state.sql), [market KPIs](sql/08_market_kpi_scoring.sql), [reconciliation](sql/09_cross_system_reconciliation.sql), [incremental load](sql/10_incremental_merge_architecture.sql).

Cases 1–10 illustrate the intended BigQuery or SQL Server design; they are not part of the runnable demo. See [validation examples](validation/data_quality_checks.sql).

---

## Runnable Event-Data Case Studies

Case studies 11–13 work on the data shape that causes the most quiet errors in delivery reporting: **status-event feeds**. One delivery produces many webhook rows; some are duplicated, some arrive hours late, and some contradict each other. [`runnable/`](runnable/) contains a seeded generator for a 15K-delivery, 75K-event synthetic dataset with those defects built in, and a runner that executes the published BigQuery SQL locally (translated to DuckDB by `sqlglot`, never hand-edited) and writes the results to [`runnable/outputs/`](runnable/outputs/).

```bash
cd runnable
python3 generate_events.py                                   # seeded, standard library only
python3 -m pip install -r requirements.txt
python3 run_cases.py
```

Three results from the committed outputs:

**"Take the latest row" hides a third of the misses.** Case 11 classifies each delivery with a fixed status priority (completed, then missed, then canceled) held in a small lookup. Compared with the usual shortcut of trusting the most recently ingested terminal row, over the trailing 28 days:

| Priority outcome | Latest-ingested outcome | Deliveries |
|---|---|---|
| MISSED | CANCELED | **46** |
| *(all other cells agree)* | | 3,414 |

46 of 142 misses — 32% — would have been reported as cancellations, which lowers the reported misses per delivery created under this demo’s rules.

**An average hides a feed outage; a percentile by day finds it.** Case 12's carrier-level average delay looks unremarkable (1–7 minutes). The exception query surfaces the two carrier-days that matter:

| Carrier | Event date (UTC) | p95 delay | Max delay |
|---|---|---|---|
| Carrier C | 2026-06-12 | 867 min | 15.1 h |
| Carrier C | 2026-06-13 | 342 min | 5.9 h |

**The wrong timestamp column moves the KPI by four points.** Same deliveries, same promise times, on-time rate computed from `event_ts` versus `ingested_ts`:

| Carrier | On-time % (event time) | On-time % (ingest time) | On time but reported late |
|---|---|---|---|
| Carrier C | 80.65 | 76.37 | 29 |
| Carrier D | 79.49 | 77.25 | 8 |
| Carrier A | 83.99 | 83.35 | 9 |
| Carrier B | 84.15 | 83.76 | 4 |

The numbers are synthetic; the failure modes are the ones this kind of feed produces. [`runnable/README.md`](runnable/README.md) documents the dataset, the defects seeded into it, and how the results were independently checked.

---

## Operations dashboard concept

This synthetic dashboard illustration shows where I’d send an operator first: markets outside capacity and an exception list. It is not a published Tableau workbook and does not connect to the runnable demo.

![Delivery operations dashboard: KPI tiles for on-time rate, utilization, failure rate and routes; a market-by-fiscal-week utilization heatmap; market priority score bars; an on-time trend against a rolling baseline; and an exception table](assets/tableau_dashboard.png)

**[→ TABLEAU.md](TABLEAU.md)** documents the semantic layer behind it: where I draw the line between SQL-owned business logic and Tableau-owned presentation logic, the Level-of-Detail expressions (`FIXED` / `INCLUDE` / `EXCLUDE`) that genuinely earn their place and the context-filter trap that makes `FIXED` silently wrong, the calculated fields behind each panel, and the two-source extract architecture — including why Tableau's incremental refresh quietly duplicates late-arriving corrections and how the upstream `MERGE` fixes it.

### The heatmap on its own

Also rendered standalone by [`assets/make_heatmap.py`](assets/make_heatmap.py):

![Slot utilization percentage by market and fiscal week, shown as a highlight table with a sequential blue color ramp](assets/kpi_heatmap.png)

Reading it the way an operations team would: **Market 09** is trending into over-capacity (104%) — a candidate for capacity-cap or routing changes; **Market 06** is persistently under-utilized — spare capacity that could absorb neighboring demand. The design intent is exception-first: the eye should land on the outliers without reading a single number.

---

## End-to-End Data Flow

The common theme: turning fragmented operational data into systems people can act on. SQL is one layer of a pipeline with sources, schedules, dependencies, and downstream consumers.

```mermaid
flowchart LR
    A[Order & Customer Systems] --> D[Scheduled SQL & Validation]
    B[Routing & Capacity Systems] --> D
    C[Delivery Execution & Carrier Feeds] --> D

    D --> E[Curated Operational Tables]
    E --> F[KPI & Reconciliation Layer]
    F --> G[Tableau Data Sources & Extracts]
    G --> H[Field Teams]
    G --> I[Operations Leadership]
    G --> J[BI & Planning Teams]

    K[Capacity Configuration<br/>Pallet & Slot Rules] --> E
    L[Store, ZIP & Market Geography] --> E
    M[Asset Inventory & Run Monitoring] -.observes.-> D
    M -.observes.-> G
```

The operating principle: analytics assets are production software. Every scheduled query, table, extract, and dashboard needs an owner, a schedule, a runtime budget, declared upstream/downstream dependencies, and a documented failure impact — so when something breaks, the blast radius is known before the first question arrives.

---

## How I Approach a Data-System Problem

1. **Define the operational decision.** What action will someone take because this output exists?
2. **Identify the authoritative sources.** Which system owns order status, route timing, capacity, geography?
3. **Define the grain.** Is a row an order, stop, route, truck, ZIP, market-day, or market-week?
4. **Normalize business dimensions once.** Source codes become stable customer/service categories in one place.
5. **Make state transitions explicit.** Planned, active, completed, failed, archived, and late-arriving records never mix accidentally.
6. **Protect the math.** `COALESCE`, `NULLIF`, `SAFE_CAST`, `SAFE_DIVIDE` — expose invalid states, never hide them.
7. **Design for validation.** Source counts, reconciliation statuses, freshness timestamps, drill-through IDs.
8. **Design for downstream consumers.** Tableau receives stable, documented fields at the correct grain.
9. **Treat schedule and performance as correctness.** Partitioning, bytes processed, refresh order, runtime.
10. **Assign ownership.** Every business-critical asset has a named owner and a recovery path.

---

## Capability Matrix

| Capability | Where it shows up |
|---|---|
| Complex SQL (CTEs, conditional aggregation, pivots) | Case studies 02, 04, 06, 07 |
| Window functions (`ROW_NUMBER`, `RANK`, rolling frames, `QUALIFY`) | 05, 08, 09, 10 |
| Geospatial analytics (BigQuery GIS) | 03 |
| Defensive SQL (`SAFE_DIVIDE`, `NULLIF`, `SAFE_CAST`, `COALESCE`) | everywhere |
| Data quality & reconciliation | 09, 12, validation suite |
| Event-stream modeling (dedup, precedence, event vs. ingestion time, time zones) | 11, 12, 13 |
| Reproducible, executed results | 11, 12, 13 ([runnable/](runnable/)) |
| Capacity & operations modeling | 01, 02, 07, 08 |
| Data engineering (incremental loads, partitioning, BI architecture) | 10 |
| SQL Server (T-SQL) and BigQuery dialects | 01, 06 vs. 02–05, 08–10 |
| Tableau semantic layer, LOD expressions, extract architecture | [TABLEAU.md](TABLEAU.md) + dashboard above |
| Query cost & performance engineering | [PERFORMANCE.md](PERFORMANCE.md) |

---

## Cost & Performance

SQL that returns the right answer can still be the wrong solution if it's too slow, too expensive, or too late for the decision it informs. **[PERFORMANCE.md](PERFORMANCE.md)** works through the cost engineering behind these queries: partition pruning arithmetic (an ~80× scan reduction on the order-detail fact), spatial pre-filtering that cuts a nearest-store search from 82M candidate pairs to ~180K, the complexity of each analytical pattern and where it degrades, why incremental `MERGE` beats full refresh by ~180× per run, and what I'd instrument to replace those estimates with measurements.
