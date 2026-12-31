import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compareBatch } from "../docs/story.js";
import { pipeline } from "../docs/lab/pipeline.js";
import { ledger, defaults, sum } from "../docs/lab/core.js";
test("Homepage replay uses the lab's balanced substitution, paired by trace", () => {
  const data = ledger(JSON.parse(fs.readFileSync("docs/lab/ledger.json")));
  const result = pipeline.run(data, defaults(pipeline));
  const { source, target, pairs, changes } = compareBatch(result.rows);
  assert.equal(source.length, 216);
  assert.equal(target.length, source.length);
  assert.equal(changes.length, 12);
  assert.equal(sum(source, "cents"), sum(target, "cents"));
  assert.ok(
    pairs.every(
      (p) =>
        p.source.trace === p.target.trace && p.source.cents === p.target.cents,
    ),
  );
  assert.equal(new Set(pairs.map((p) => p.target.id)).size, target.length);
});
