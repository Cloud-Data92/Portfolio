-- Fails if joining channel costs drops or repeats an order.
select count(*) as orders
from {{ ref('fct_orders') }}
having count(*) <> (select count(*) from {{ ref('stg_orders') }})
