# Where did service slip?

The network was on time for 91.34% of 29,614 deliveries. That average hid a local problem: Carrier C was on time for 74.98% of its West Side deliveries, against 90.81% elsewhere. Late dispatch was the recorded reason for 127 of its 280 West Side misses, so I'd check dispatch cutoffs first.

**[Open the live map](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Communityheatmap)** · **[Open the live dashboard](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Last-miledelivery)**

[![Chicago street map shaded by late delivery rate, with details for the selected community](../docs/assets/delivery-map.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Communityheatmap)

[![On-time rate by zone and carrier, with Carrier C on the West Side at 75.0%](../docs/assets/delivery-dashboard.png)](https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Last-miledelivery)

Click a community on the map, or a cell in the grid, to see what is behind its number.

## Files

- [`last-mile-delivery.twbx`](last-mile-delivery.twbx) is the packaged Tableau workbook with both dashboards.
- [`deliveries.csv`](deliveries.csv) has one row per completed delivery. The workbook packages these as totals.

Deliveries and carriers are synthetic. The map uses public [City of Chicago community area boundaries](https://data.cityofchicago.org/Facilities-Geographic-Boundaries/Boundaries-Community-Areas/igwz-8jzy), and the nine zones are my own grouping. The street background comes from Tableau (© Mapbox, © OpenStreetMap). Route mix can differ by area, so this shows where to look, not who is at fault.

---

[![Matthew Cicco — Scenario Lab](../docs/assets/mark.svg)](https://cloud-data92.github.io/Portfolio/) **[Explore the related interactive scenario](https://cloud-data92.github.io/Portfolio/lab/?case=capacity)** · [KPI lineage](https://cloud-data92.github.io/Portfolio/lineage.html#capacity)

The interactive lab uses a separate shared synthetic ledger. The original project above retains its own data and results.
