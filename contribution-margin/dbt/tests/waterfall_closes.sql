-- Fails if the start plus the six changes does not land on the Q4 2025 total.
select
    sum(amount_cents) filter (where step_no < 8) as reached,
    sum(amount_cents) filter (where step_no = 8) as expected
from {{ ref('q4_waterfall') }}
having reached <> expected
