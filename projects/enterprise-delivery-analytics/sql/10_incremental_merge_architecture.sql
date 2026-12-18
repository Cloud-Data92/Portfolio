-- ============================================================================
-- Case Study 10: Incremental BigQuery→Tableau Load (Idempotent MERGE)
-- Dialect: BigQuery
-- ============================================================================
-- BUSINESS PROBLEM
-- Operational dashboards needed BOTH a small aggregated KPI layer and a
-- multi-million-row order-detail layer. One extract and one refresh schedule
-- for everything meant slow refreshes and unnecessary load. The architecture
-- separates them:
--
--   Operational source systems
--           |
--           v
--   BigQuery raw / staged data
--           |
--           +-- Curated order-detail fact
--           |     * partitioned by business date
--           |     * clustered by market / carrier / store
--           |     * incremental MERGE with a late-data lookback  <-- this file
--           |
--           +-- Pre-aggregated KPI fact
--                 * market/week/day summaries, small & fast to refresh
--           |
--           v
--   Tableau
--       * KPI source: broader but less frequent refresh
--       * Order-detail source: incremental, more frequent refresh
--
-- Different freshness and performance needs = different data products,
-- sharing conformed dimensions (market, carrier, fiscal week, store, vehicle).
--
-- PROVENANCE: original SQL written for this portfolio against an invented
-- schema. Not employer code; contains no production identifiers, data, or
-- configuration. See NOTICE.md at the repository root.
-- ============================================================================

-- Design sample, not provisioned here. Both tables use non-null order_id,
-- work_order_id, updated_timestamp, and a stable numeric source_version.
-- source_version breaks ties when timestamps are equal. An immutable
-- ingested_timestamp on raw events is when the warehouse received the row.
-- Advance last_successful_refresh only after this batch and its checks pass.
-- Check target key uniqueness and quarantine null keys before each batch.
-- Ingestion overlap is bounded; a full backfill is a separate operation.
MERGE `portfolio_demo.curated_order_detail` AS target
USING (
    SELECT
        order_id,
        work_order_id,
        business_date,
        market_id,
        carrier_id,
        store_id,
        vehicle_id,
        delivery_status,
        invoiced_amount,
        updated_timestamp,
        source_version
    FROM `portfolio_demo.raw_order_events`
    -- Lookback window captures late-arriving or corrected source events
    WHERE ingested_timestamp >= TIMESTAMP_SUB(
        @last_successful_refresh,
        INTERVAL 2 DAY
    )
      AND ingested_timestamp < @batch_cutoff
      AND order_id IS NOT NULL AND work_order_id IS NOT NULL
      AND updated_timestamp IS NOT NULL AND source_version IS NOT NULL

    -- Latest-row qualification: repeated source events for the same order
    -- must not produce duplicate current records
    QUALIFY ROW_NUMBER() OVER (
        PARTITION BY order_id, work_order_id
        ORDER BY updated_timestamp DESC, source_version DESC
    ) = 1
) AS source
ON  target.order_id      = source.order_id
AND target.work_order_id = source.work_order_id

-- Update only when the source is genuinely newer — reruns are harmless
WHEN MATCHED AND (source.updated_timestamp > target.updated_timestamp
    OR (source.updated_timestamp = target.updated_timestamp
        AND source.source_version > target.source_version))
THEN UPDATE SET
    business_date     = source.business_date,
    market_id         = source.market_id,
    carrier_id        = source.carrier_id,
    store_id          = source.store_id,
    vehicle_id        = source.vehicle_id,
    delivery_status   = source.delivery_status,
    invoiced_amount   = source.invoiced_amount,
    updated_timestamp = source.updated_timestamp,
    source_version    = source.source_version

WHEN NOT MATCHED THEN
INSERT (
    order_id, work_order_id, business_date, market_id, carrier_id,
    store_id, vehicle_id, delivery_status, invoiced_amount, updated_timestamp, source_version
)
VALUES (
    source.order_id, source.work_order_id, source.business_date,
    source.market_id, source.carrier_id, source.store_id, source.vehicle_id,
    source.delivery_status, source.invoiced_amount, source.updated_timestamp, source.source_version
);


-- ============================================================================
-- TABLE DESIGN: partition and cluster by the fields users actually filter on
-- ============================================================================
-- CREATE TABLE `portfolio_demo.curated_order_detail`
-- PARTITION BY business_date
-- CLUSTER BY market_id, carrier_id, store_id
-- AS SELECT ... ;

-- ============================================================================
-- DESIGN DECISIONS
--   * With unique non-null target keys, replaying a batch is idempotent.
--   * Matching on stable keys allows a correction to move a business date.
--     This version does not constrain target partitions: inspect bytes scanned.
--     If adding target partition bounds, include both old and new dates or
--     an existing row might not match and could be inserted twice.
--   * The overlap covers recent receipt-time gaps, not every possible gap.
--   * Tableau is NOT the transformation engine — expensive joins and
--     aggregation happen upstream in BigQuery
--   * KPI and detail layers carry independent refresh schedules and SLAs
--   * Market-volume-based phased rollout controlled both technical and
--     adoption risk when scaling the dashboards
-- ============================================================================
