# Contribution margin in dbt

The same orders as the [main project](../), split into small models that each do one job.

| Model | One row per | What it does |
| --- | --- | --- |
| [`stg_orders`](models/stg_orders.sql) | Order | Names the columns and turns money into whole cents |
| [`fct_orders`](models/fct_orders.sql) | Order | Adds the channel fee, fulfillment cost and contribution |
| [`q4_contribution`](models/q4_contribution.sql) | Product and channel | Puts Q4 2025 beside Q4 2024 |
| [`q4_waterfall`](models/q4_waterfall.sql) | Step | Explains the change from $228,801.74 to $219,833.80 |

Fee rates and base costs live in [`channel_costs.csv`](seeds/channel_costs.csv), so a rate can change without touching the SQL.

## What the tests catch

| If this goes wrong | This test fails |
| --- | --- |
| An order appears twice | `unique` on `order_id` |
| Discounts and refunds don't add up to net sales | `order_money_adds_up` |
| An order has a channel with no cost | `relationships` to `channel_costs` |
| The join drops or repeats orders | `no_orders_lost` |
| The 2025 Marketplace fee isn't applied | `marketplace_fee_changes_in_2025` |
| The waterfall doesn't land on the Q4 2025 total | `waterfall_closes` |

## Run it

From this folder:

```sh
pip install -r requirements.txt
dbt build --profiles-dir .
python check.py
```

`check.py` compares the dbt tables with the published results in [`analysis.csv`](../analysis.csv). Buyer groups are still built only in [`model.sql`](../model.sql).

The data is synthetic and the project runs locally in DuckDB.
