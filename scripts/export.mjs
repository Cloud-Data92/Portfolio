import fs from "node:fs";
import { ledger, defaults } from "../docs/lab/core.js";
import { cases } from "../docs/lab/catalog.js";
const data = ledger(
  JSON.parse(fs.readFileSync(process.argv[2] || "docs/lab/ledger.json")),
);
for (const [key, s] of Object.entries(cases)) {
  const cfg = defaults(s);
  const sets = [{}, s.baseline, ...(s.variants || [])];
  for (const mode of s.controls.find((x) => x.key === "mode")?.options || [])
    sets.push({ mode, severity: 100 });
  for (const [i, v] of sets.entries()) {
    const { rows, tables } = s.run(data, { ...cfg, ...v });
    const expected =
      key === "pipeline"
        ? rows
            .filter((x) => x.expected !== x.present)
            .map((x) => ({
              id: x.id,
              reason: x.expected ? "Missing" : "Unexpected",
            }))
        : rows;
    console.log(JSON.stringify({ key, i, tables, expected }));
  }
}
