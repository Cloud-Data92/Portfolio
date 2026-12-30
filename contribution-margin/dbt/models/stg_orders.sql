-- One row per order. Money becomes whole cents so nothing is lost to rounding.
select
    OrderID as order_id,
    OrderDate::date as order_date,
    Channel as channel,
    Category as category,
    Product as product,
    Units::int as units,
    Returned::int as returned,
    (GrossSales::decimal(13, 2) * 100)::bigint as gross_cents,
    (Discount::decimal(13, 2) * 100)::bigint as discount_cents,
    (Refund::decimal(13, 2) * 100)::bigint as refund_cents,
    (NetSales::decimal(13, 2) * 100)::bigint as net_cents,
    (Cost::decimal(13, 2) * 100)::bigint as cost_cents
from {{ source('shop', 'orders') }}
