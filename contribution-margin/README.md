# Which growth paid for itself?

Q4 net sales rose 13.30% year over year, but contribution fell by $8,967.94. [Commerce margin](../commerce-margin/) stops at gross profit. This project takes the same orders through selling fees and fulfillment to find where the growth stopped paying.

[![Contribution margin dashboard in Tableau](../docs/assets/contribution-margin.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Contributionmargin_17986000727950/Contributionmargin)

[Open the live dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Contributionmargin_17986000727950/Contributionmargin)

| Q4 | 2024 | 2025 |
| --- | ---: | ---: |
| Net sales | $668,167.63 | $757,036.81 |
| Contribution | $228,801.74 | $219,833.80 |
| Contribution margin | 34.24% | 29.04% |

## What it shows

- **Channels:** Web lost the most, down $11,879.59. Marketplace lost $8,027.51 while its fee rose from 11.5% to 15.5%. App gained $10,939.16.
- **Products:** Arc lamp accounts for $6,824.36 of the $7,613.97 decline in Lighting.
- **Fees:** Repricing the same Q4 2025 Marketplace orders at the old fee adds $8,646.18. This assumes demand would not change.
- **Buyers:** Those who first ordered in Q2 2024 contributed $116.52 each within four quarters, against $103.90 for Q4. The average includes buyers who never came back.

## How it works

- [`model.sql`](model.sql) builds an order fact table with day, product, buyer and channel dimensions. Money stays in whole cents until the final step.
- [`run.py`](run.py) rebuilds every order, fee, waterfall step and buyer group in plain Python and compares the results.
- [`contribution-margin.twbx`](contribution-margin.twbx) is the packaged Tableau workbook. Select a category to see its products.

**Contribution** is net sales less product cost, selling fees and fulfillment. It excludes overhead and advertising.

## Run it

```sh
pip install -r requirements.txt
python run.py
```

Orders, buyers, fees and fulfillment costs are synthetic. The waterfall shows what changed in the accounts, not what caused it. The model ran locally in DuckDB.
