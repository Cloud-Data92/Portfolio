# Matthew Cicco | SQL, BI & Operations Analytics

I build SQL models and dashboards for operations teams. At The Home Depot, I worked on last-mile delivery: how much capacity was left, which deliveries needed attention, and whether the numbers from different systems agreed. My reporting supported more than 200 field and leadership users. I worked primarily in BigQuery, SQL Server, and Tableau.

[Data engineering work sample: from delivery events to a scorecard](projects/enterprise-delivery-analytics/DELIVERY-DATA-ENGINEERING.md)

## Selected projects

### 1. When the latest delivery status is wrong

A delivery can be marked missed and then receive a cancellation event. If the scorecard just takes the last event received, it can bury the miss. I modeled one outcome per delivery, kept pending deliveries visible, and compared the result with the latest-event shortcut. In the synthetic 28-day sample, the shortcut labeled **46 of 142 misses** as cancellations.

[Read the SQL](projects/enterprise-delivery-analytics/sql/11_terminal_outcome_precedence.sql) · [See the result](projects/enterprise-delivery-analytics/runnable/outputs/11_terminal_outcome_precedence__q2.csv) · [Run the demo locally](projects/enterprise-delivery-analytics/runnable/)

### 2. A headcount and KPI readout a leader can use

I rebuilt month-end headcount from hire, transfer, and termination events, then compared actuals with plan. The brief shows the decision I’d bring to the meeting: where the staffing gap is concentrated, what a hiring freeze would change, and which numbers need a caveat.

[Read the one-page brief](projects/strategy-ops-analytics/BRIEF.md) · [View the SQL and results](projects/strategy-ops-analytics/)

### 3. A sales load that explains what it rejected

I built a small Python and SQL pipeline that turns messy sales rows into a star schema. The sample load lands **3,000 facts**, removes **90 duplicates**, and saves **49 rejected rows** with reasons so they can be investigated instead of silently dropped.

[View the pipeline, schema, and tests](projects/etl-data-warehouse/)

**More examples:** [Delivery capacity, GIS, and Tableau](projects/enterprise-delivery-analytics/) · [SQLite market analysis](projects/sql-stock-analytics/) · [Local AI and Discord projects](projects/discord-bots/)

The samples here use synthetic data and invented schemas, not employer code or records. The runnable BigQuery examples are tested locally in DuckDB after SQL translation. Other SQL examples are labeled as design samples, and some home-lab projects are documentation only.

[Portfolio site](https://cloud-data92.github.io/Portfolio/) · [Provenance](NOTICE.md)
