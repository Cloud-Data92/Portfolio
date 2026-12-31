# Synthetic warehouse lab

Personal project. The free default is DuckDB. Snowflake is an unexecuted SQL port. The existing dbt project is independent personal work. No cloud account is necessary.

From the repository root with the environment in the main README active, run `make generate`. This rebuilds only the owned synthetic demo database, batch files and static evidence. Open the database for inspection with Python.

```python
import duckdb
db = duckdb.connect("build/synthetic.duckdb", read_only=True)
db.sql("SELECT * FROM raw.load_audit ORDER BY loaded_at,source_file").show()
db.sql("SELECT * FROM analytics.deliveries WHERE order_id='O-000029'").show()
db.sql("SELECT * FROM analytics.route_history WHERE order_id='O-000041'").show()
```

## One ledger, two drops

The generator uses seed 7301. Day is an offset from 2025-12-01. Zone indexes the nine fictional markets in reading order. Minute is UTC since midnight. Draw is the random input to stable scenario choices. Vendor and SKU are zero-based synthetic codes. Miles is trip distance. Sorted position supplies the immutable key within this dataset. Use a fresh database when changing scale.

`build/synthetic/manifest.json` lists seven paired CSV and Parquet files with row counts and SHA-256 digests. Fields use UTC timestamps without time zones and integer USD cents. Empty values are nulls. Each file uses the same typed envelope. Entity and record ID identify a fact. Source file and physical position identify an immutable receipt. Order ID connects feeds, except capacity which joins by market and order date.

| Entity | Grain | Deliberate conditions |
|---|---|---|
| orders | one purchase | base price before concessions |
| events | one status event and revision | every 13th route repeats, 17th proof is late, 29th eligible order gets a corrected cancellation, 31st shipment arrives late, 37th adds a malformed copy |
| invoices | one signed charge or credit line | every 43rd absent, 11th overbilled, 55th credited, 47th charge repeated, subject to precedence |
| snapshots | one route assignment at a point in time | retain assignment and final state, alternate driver every 41st order |
| capacity | one market-day | booked slots versus realized orders |

The scenario controls generate alternative failure assumptions on the same ledger. Their fault rates are independent from these fixed batches. Archived Tableau fixtures remain separate for reproducibility. [KPI definitions and sample queries](../docs/lineage.html) cover both populations.

## Recovery exercise

The first drop is stamped 20251229T000000Z. The 060000Z drop contains delayed webhook receipts and final snapshots. Business time determines final status. Receipt time determines when data is available. Highest revision wins, then receipt time, source path and file position. Each transaction checks the manifest before merging just the affected keys. Missing IDs are held in staging.rejections. Duplicate source rows remain visible in RAW. Retain all snapshots with half-open validity intervals. No expiration is applied.

| Run | Outcome | Receipts | Facts | Delivered / 5,438 |
|---|---|---:|---:|---:|
| LAB-01 | Initial | 27,770 | 27,093 | 4,943 |
| LAB-02 | Inject failure after events, roll back | 27,770 | 27,093 | 4,943 |
| LAB-03 | Retry both files | 33,878 | 33,025 | 5,438 |
| LAB-04 | Repeat late drop | 33,878 | 33,025 | 5,438 |

146 invalid receipts stay quarantined. Counting by arrival would close 5,279. Failure rows count attempted input, including rolled back data. load_audit stores real load timestamps. The public replay.json uses the paired CSV digest and omits wall-clock times because Parquet encodings can vary across platforms. The loader verifies each actual Parquet checksum and stores it in raw.load_audit. The walkthrough reads that file and never writes to a database. For another retry, open the generated database read/write in Python and call `warehouse.run.load(db, "20251229T060000Z", "LAB-05")` with a fresh run ID. Run from the repo root. Batches are immutable. An altered file should be restored from the same seed or given a fresh batch ID.

## Snowflake port

Review only. Use an explicitly approved disposable environment, a fresh namespace, a client supporting PUT and SnowSQL substitution, and stop on errors. No trial, account or role was used. Read [snowflake.sql](snowflake.sql) in sections. Its optional monitor requires appropriate privileges. Credit thresholds and auto-suspend do not guarantee zero charges. Keep the warehouse suspended until controls are ready.

Use absolute `root` pointing to build/synthetic, `batch` from the table above, unique `run` and Boolean `simulate`. Run setup once. Run the repeat section in the same session with the four combinations from the table, setting simulate true only on the second. CSV SHA-256 comes from manifest.csv and must be verified locally before PUT. The port audits merge attempts. Client PUT and COPY failures precede the transaction and need client or query-history inspection. The DuckDB implementation verifies Parquet digests on every load. Review [teardown.sql](teardown.sql) separately before dropping only the lab objects.

References include [PUT](https://docs.snowflake.com/en/sql-reference/sql/put), [COPY INTO](https://docs.snowflake.com/en/sql-reference/sql/copy-into-table), [MERGE](https://docs.snowflake.com/en/sql-reference/sql/merge) and [resource monitors](https://docs.snowflake.com/en/sql-reference/sql/create-resource-monitor).

## BigQuery mapping

Use raw, staging and analytics datasets. Load Parquet from a same-location Cloud Storage bucket into a batch landing table, carrying a stable source row ordinal from export. Use TIMESTAMP for UTC instants, INT64 for cents and explicit DATE(event_at, 'UTC') for partitioning. Cluster on entity and record_id. QUALIFY the winner before MERGE. Enumerate columns in UPDATE and INSERT. Use NOT EXISTS instead of DuckDB ANTI JOIN, COUNTIF instead of aggregate FILTER and SAFE_DIVIDE for rates. Wrap related DML in a transaction and log failures after rollback. These are implementation notes only. See [Parquet loading](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-parquet) and [GoogleSQL DML](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/dml-syntax).
