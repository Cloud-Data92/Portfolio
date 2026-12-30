select product, channel
from {{ ref('q4_contribution') }}
group by product, channel
having count(*) > 1
