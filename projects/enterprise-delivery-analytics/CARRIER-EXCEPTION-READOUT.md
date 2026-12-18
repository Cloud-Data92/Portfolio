# Was the delivery late, or was the update late?

**Decision:** Keep carrier service and feed health separate on the weekly scorecard. A queue backlog should create a data-quality exception, not flip a delivery from on time to late.

My working question is simple: if the carrier reports a delivery after its promise time, did the delivery itself happen late? I used the carrier’s event timestamp to measure service and the warehouse’s first receipt timestamp to measure the feed. The example compares both on the same deliveries, including deliveries without a completion event in the denominator.

In the synthetic cohort, Carrier C was **80.65% on time by event time versus 76.37% by receipt time**. For 29 deliveries, the completion happened by the promise time but reached the warehouse afterward. On June 12 and 13, unusually large receipt delays surfaced in a separate feed-health query.

| Exception | Owner to start with | What to check |
|---|---|---|
| Completion event is after promise | Delivery operations | Confirm the promise timestamp, then investigate the delivery |
| Completion is on time but receipt is late | Integration team | Check whether receipt delays cluster by carrier and day |
| No completion event | Reconciliation owner | Confirm whether the delivery is still open or the source is missing a status |

[SQL](sql/12_event_vs_ingestion_latency.sql) · [KPI comparison](runnable/outputs/12_event_vs_ingestion_latency__q3.csv) · [Carrier-day exceptions](runnable/outputs/12_event_vs_ingestion_latency__q2.csv)

The data and carrier labels are invented. Case 12 produces the carrier-level comparison and daily feed exceptions; the routing table above is the action I’d take, not an automated workflow in this repo.
