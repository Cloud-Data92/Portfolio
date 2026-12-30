# What did growth cost in margin?

Net sales grew 14.43% from 2024 to 2025, while gross margin slipped from 45.09% to 42.04%. Marketplace brought in 67.66% of the sales gain, but its margin fell from 42.54% to 36.56% as discounts rose.

**[Open the live dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/E-commerceperformance_17985954725420/E-commerceperformance)**

[![Each channel's sales and margin moving from 2024 to 2025, with margin change by product](../docs/assets/commerce-dashboard.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/E-commerceperformance_17985954725420/E-commerceperformance)

Click a measure to redraw both charts, or a channel to see its products.

## How it works

- [`model.sql`](model.sql) turns 36,663 synthetic orders into a fact table, two dimensions and a monthly summary. It flags duplicates, missing values and receipts that don't add up.
- [`run.py`](run.py) stops on any flagged row, then compares totals by year and channel with [`expected.json`](expected.json). It also plants a duplicate, a wrong total and a missing value to prove the checks catch them.
- [`ecommerce-performance.twbx`](ecommerce-performance.twbx) is the packaged Tableau workbook, with the orders totaled by month, region, channel and product.

## Run it

```sh
pip install -r requirements.txt
python run.py
```

The data can't show how many orders would have been placed without a discount, so the discount pattern is a lead to investigate, not a proven cause.
