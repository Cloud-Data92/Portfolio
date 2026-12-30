-- Fails if gross sales less discounts and refunds does not equal net sales.
select order_id
from {{ ref('stg_orders') }}
where gross_cents - discount_cents - refund_cents <> net_cents
