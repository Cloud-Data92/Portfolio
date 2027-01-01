import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  auditInvoices,
  auditRecords,
  exceptionTypes,
  variety,
} from "../docs/story.js";
import { metrics, slotDay, slotWeek } from "../docs/slots.js";
import { ledger, defaults, sum, vendors } from "../docs/lab/core.js";
import { billing, risk } from "../docs/lab/finance.js";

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

test("Slot totals roll up from stores to ZIP groups to markets", () => {
  const map = JSON.parse(fs.readFileSync("docs/slot-map.json"));
  const stores = map.markets.flatMap((m) => m.groups.flatMap((g) => g.stores));
  const zips = map.markets.flatMap((m) => m.groups.map((g) => g.zip));
  assert.equal(new Set(stores.map((s) => s[0])).size, stores.length);
  assert.equal(new Set(zips).size, zips.length);
  // Markets cross state lines, and every ZIP group has several stores.
  assert.ok(map.markets.filter((m) => new Set(m.groups.map((g) => g.state)).size > 1).length >= 12);
  assert.ok(map.markets.every((m) => m.groups.every((g) => g.stores.length >= 3)));
  assert.ok(stores.every(([, x, y]) => x > 0 && x < map.width && y > 0 && y < map.height));
  for (let day = 0; day < 7; day++)
    for (const demand of [-20, 0, 30]) {
      const markets = slotDay(map, day, demand);
      assert.deepEqual(markets, slotDay(map, day, demand));
      for (const market of markets) {
        assert.equal(market.booked, sum(market.groups, "booked"));
        assert.equal(market.slots, sum(market.groups, "slots"));
        for (const group of market.groups) {
          assert.equal(group.booked, sum(group.stores, "booked"));
          assert.equal(group.slots, sum(group.stores, "slots"));
          for (const level of [market, group, ...group.stores]) {
            assert.equal(level.booked, level.am[0] + level.pm[0]);
            assert.equal(level.slots, level.am[1] + level.pm[1]);
            assert.equal(level.status === "over", level.booked > level.slots);
          }
        }
      }
      // The opening demand shows every status on the map each day.
      if (!demand)
        for (const status of ["over", "near", "under"])
          assert.ok(markets.some((m) => m.groups.some((g) => g.status === status)));
    }
});

test("The weekly chart matches the map, and flatbed plus box equals the total", () => {
  const map = JSON.parse(fs.readFileSync("docs/slot-map.json"));
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " " + b);
  const all = slotWeek(map, 0),
    flatbed = slotWeek(map, 0, "Flatbed"),
    box = slotWeek(map, 0, "Box");
  for (let day = 0; day < 7; day++) {
    const shown = slotDay(map, day, 0);
    all.forEach((market, i) => {
      assert.equal(market.week[day].booked, shown[i].booked);
      assert.equal(market.week[day].slots, shown[i].slots);
      market.groups.forEach((g, j) =>
        assert.equal(g.week[day].booked, shown[i].groups[j].booked),
      );
    });
  }
  all.forEach((market, i) => {
    for (const key of ["booked", "slots", "used", "hours", "onTime", "done"]) {
      near(market.total[key], sum(market.week, key));
      near(market.total[key], sum(market.groups, (g) => g.total[key]));
      near(market.total[key], flatbed[i].total[key] + box[i].total[key]);
    }
    for (const day of [...market.week, ...market.groups.flatMap((g) => g.week)]) {
      assert.ok(day.onTime >= 0 && day.onTime <= day.done && day.done <= day.slots);
      assert.ok(Object.values(metrics).every((m) => m.tone(day[m.parts[0]] / day[m.parts[1]])));
    }
  });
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
