-- One row per product and channel: fourth quarter of 2025 beside the same quarter of 2024.
select
    category,
    product,
    channel,
    sum(net_cents) filter (where order_year = 2024) as sales_2024_cents,
    sum(net_cents) filter (where order_year = 2025) as sales_2025_cents,
    sum(contribution_cents) filter (where order_year = 2024) as contribution_2024_cents,
    sum(contribution_cents) filter (where order_year = 2025) as contribution_2025_cents
from {{ ref('fct_orders') }}
where order_quarter = 4
group by category, product, channel
