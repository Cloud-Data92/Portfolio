import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  auditInvoices,
  auditRecords,
  exceptionTypes,
  slotWeek,
  variety,
} from "../docs/story.js";
import { ledger, defaults, sum, vendors } from "../docs/lab/core.js";
import { billing, risk } from "../docs/lab/finance.js";
import { capacity } from "../docs/lab/capacity.js";

const data = ledger(JSON.parse(fs.readFileSync("docs/lab/ledger.json")));

test("Invoice audit totals tie to the lab, and each exception is counted once", () => {
  const { rows } = billing.run(data, defaults(billing));
  const all = auditInvoices(rows);
  assert.equal(all.list.length, rows.filter((r) => r.issue).length);
  assert.equal(sum(all.groups, "count"), all.list.length);
  assert.equal(sum(all.groups, "variance"), all.variance);
  assert.equal(all.charged - all.contract, all.variance);
  let count = 0;
  for (const carrier of vendors)
    for (const [type] of exceptionTypes) {
      const view = auditInvoices(rows, { carrier, type });
      count += view.list.length;
      assert.ok(view.list.every((r) => r.vendor === carrier && r.reason === type));
      assert.equal(view.charged - view.contract, view.variance);
    }
  assert.equal(count, all.list.length);
  const only = (type) => auditInvoices(rows, { type }).list;
  assert.ok(only("Duplicate").every((r) => r.lines === 2 && r.variance > 0));
  assert.ok(only("Missing").every((r) => r.lines === 0 && r.variance === -r.expected));
});

test("Slot report compares booked with available inside each market and window", () => {
  for (const uplift of [-20, -12, 16, 40]) {
    const week = slotWeek(data, capacity, defaults(capacity), uplift);
    assert.equal(week.length, 7);
    for (const { weekday, markets } of week) {
      assert.equal(markets.length, 9);
      const { rows } = capacity.run(data, {
        ...defaults(capacity),
        weekday,
        uplift,
        target: 100,
      });
      assert.equal(sum(markets, "booked"), sum(rows, "forecast"));
      assert.equal(sum(markets, "available"), sum(rows, "available"));
      for (const m of markets) {
        const over = sum(m.windows, (w) => Math.max(0, w.booked - w.available));
        assert.equal(m.over, over);
        assert.equal(m.status === "over", over > 0);
        if (m.status === "near") assert.ok(m.booked >= 0.9 * m.available);
        if (m.status === "under") assert.ok(m.booked <= 0.8 * m.available);
      }
      // The opening view shows every status, whichever day is selected.
      if (uplift === -12)
        for (const status of ["over", "near", "under"])
          assert.ok(markets.some((m) => m.status === status), weekday + " " + status);
    }
  }
});

test("Record audit flags by signal count and clears IDs that only differ in format", () => {
  const { signals } = risk.run(data, defaults(risk)).tables;
  let before = Infinity;
  for (const needed of [1, 2, 3]) {
    const { review, cleared } = auditRecords(signals, needed);
    assert.ok(review.length < before);
    before = review.length;
    assert.ok(review.every((r) => r.count >= needed));
    assert.ok(cleared.every((r) => r.sameId && !r.flags[2] && r.count === needed - 1));
    assert.ok(review.every((r) => /^R-\d{6}$/.test(r.id)));
    const ids = new Set(review.map((r) => r.id));
    assert.ok(cleared.every((r) => !ids.has(r.id)));
    const sample = variety(review, 5);
    assert.equal(new Set(sample.map((r) => r.id)).size, 5);
  }
});
