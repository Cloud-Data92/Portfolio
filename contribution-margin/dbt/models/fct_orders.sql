-- One row per order, with what is left after product cost, selling fees and fulfillment.
with costed as (
    select
        o.*,
        year(o.order_date) as order_year,
        quarter(o.order_date) as order_quarter,
        -- Fees are in basis points. Adding 5,000 before dividing rounds to the nearest cent.
        (o.net_cents * case when year(o.order_date) = 2024 then c.fee_bps_2024 else c.fee_bps_2025 end
            + 5000) // 10000 as fee_cents,
        c.base_cents + 95 * (o.units - 1) + 450 * o.returned as fulfillment_cents
    from {{ ref('stg_orders') }} as o
    inner join {{ ref('channel_costs') }} as c on o.channel = c.channel
)

select
    *,
    net_cents - cost_cents - fee_cents - fulfillment_cents as contribution_cents
from costed
