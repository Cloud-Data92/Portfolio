# Which delivery status is right?

Three feeds report on the same order, and they don't always agree. On October 26, one order was completed at 8:23 AM. A webhook then delivered an old "missed" update at 9:42. A report that trusts whatever arrived last would call that delivery missed.

[![Completion rate by last update and by final status, a feed check, and the update history for one order](../docs/assets/delivery-status-check.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Deliverystatuscheck/Deliverystatus)

[Open the live dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Deliverystatuscheck/Deliverystatus)

Trusting the last update gives a completion rate of 86.0%. Picking the right status gives 92.0%. Those 6 points come from fixing 337 statuses, not from better delivery.

## How the status is picked

1. Skip repeats, updates after the cutoff, and updates with no time or an unknown status.
2. Match each feed's ID to an order. If it matches none or two, leave it alone.
3. Any completed update wins. If there isn't one, a missed update wins. Otherwise the order is still open.
4. Cancelled orders keep their last update and stay out of the rate.

## What's in the dashboard

| Page | Shows |
| --- | --- |
| [Delivery status](https://public.tableau.com/app/profile/matthew.cicco/viz/Deliverystatuscheck/Deliverystatus) | The rate by week, which feed was wrong, and every update behind one order |
| [Update log](https://public.tableau.com/app/profile/matthew.cicco/viz/Deliverystatuscheck/Updatelog) | 37,650 updates received, 1,460 not usable, and why |
| [Route changes](https://public.tableau.com/app/profile/matthew.cicco/viz/Deliverystatuscheck/Routechanges) | Routes planned the night before against the routes that ran |

## Files

- [`generate.py`](generate.py) makes the data, problems included.
- [`model.sql`](model.sql) picks one status per work order.
- [`run.py`](run.py) recounts every status in plain Python, tries 11 small cases, and checks that the Tableau file agrees.
- [`delivery-status-check.twbx`](delivery-status-check.twbx) is the packaged Tableau workbook.

## Run it

```sh
pip install -r requirements.txt
python run.py
```

The data is synthetic and runs locally in DuckDB. The 60-minute mark for a late update is an example, not a real target.

---

[![Matthew Cicco — Scenario Lab](../docs/assets/mark.svg)](https://matthewcicco.com/) **[Explore the related interactive scenario](https://matthewcicco.com/lab/?case=webhook)** · [KPI lineage](https://matthewcicco.com/lineage.html#webhook)
