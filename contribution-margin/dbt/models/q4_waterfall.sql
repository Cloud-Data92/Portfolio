-- One row per step from Q4 2024 contribution to Q4 2025. The six changes explain the whole gap.
with signed as (
    select
        *,
        case when order_year = 2025 then 1 else -1 end as direction
    from {{ ref('fct_orders') }}
    where order_quarter = 4
),

steps as (
    select 1 as step_no, 'Q4 2024' as step, sum(contribution_cents) as amount_cents from signed where order_year = 2024
    union all select 2, 'Gross sales', sum(gross_cents * direction) from signed
    union all select 3, 'Discounts', -sum(discount_cents * direction) from signed
    union all select 4, 'Refunds', -sum(refund_cents * direction) from signed
    union all select 5, 'Product cost', -sum(cost_cents * direction) from signed
    union all select 6, 'Fulfillment', -sum(fulfillment_cents * direction) from signed
    union all select 7, 'Fees', -sum(fee_cents * direction) from signed
    union all select 8, 'Q4 2025', sum(contribution_cents) from signed where order_year = 2025
)

select * from steps
