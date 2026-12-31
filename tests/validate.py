"""Execute the displayed SQL on exactly the same inputs as the browser."""
import json
import subprocess
import tempfile
from pathlib import Path

import duckdb

db = duckdb.connect()
count = 0
with tempfile.TemporaryDirectory() as temp:
    for line in subprocess.check_output(["node", "scripts/export.mjs"], text=True).splitlines():
        fixture = json.loads(line)
        key = fixture["key"]
        for name, table in fixture["tables"].items():
            path = Path(temp, name + ".json")
            path.write_text(json.dumps(table))
            db.execute(f"CREATE OR REPLACE TABLE {name} AS FROM read_json_auto('{path}',sample_size=-1)")
        db.execute(Path(f"docs/lab/sql/{key}.sql").read_text())
        fields = [x[0] for x in db.description]
        actual = db.fetchall()
        want = sorted(fixture["expected"], key=lambda x: x["id"])
        assert len(actual) == len(want), (key, len(actual), len(want))
        for row, record in zip(actual, want):
            for k, v in zip(fields, row):
                if k == "no_show":
                    continue
                assert record[k] == v, (key, fixture["i"], k, record, v)
        count += 1
print(f"PASS {count} DuckDB comparisons")
