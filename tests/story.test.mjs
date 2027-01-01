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

import { billingExamples, weekPlan } from "../docs/story.js";
import { billing } from "../docs/lab/finance.js";
import { capacity } from "../docs/lab/capacity.js";

test("The invoice illustration sums absolute discrepancies in cents, including the absent charge", () => {
  const data = ledger(JSON.parse(fs.readFileSync("docs/lab/ledger.json")));
  const sample = billingExamples(billing.run(data, defaults(billing)).rows);
  assert.equal(new Set(sample.map((row) => row.id)).size, 6);
  assert.deepEqual(
    sample.filter((row) => row.issue).map((row) => row.reason),
    ["Duplicate", "Rate variance", "Missing"],
  );
  assert.equal(
    sum(sample, (row) => Math.abs(row.billed - row.expected)),
    3575,
  );
});

test("Weekly shortages compare demand to supply inside each market and time slot", () => {
  const data = ledger(JSON.parse(fs.readFileSync("docs/lab/ledger.json")));
  const plan = defaults(capacity);
  for (const uplift of [-20, 16, 70]) {
    const week = weekPlan(data, capacity, plan, uplift);
    assert.equal(week.length, 7);
    for (const day of week) {
      const { rows } = capacity.run(data, {
        ...plan,
        weekday: day.weekday,
        target: 100,
        uplift,
      });
      assert.equal(
        day.gap,
        sum(rows, (r) => Math.max(0, r.forecast - r.available)),
      );
      assert.equal(
        day.gap,
        sum(day.chart, (a) => a[3]),
      );
    }
  }
});
