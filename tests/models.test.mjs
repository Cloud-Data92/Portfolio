import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ledger, defaults, feeds, vendors, sum } from "../docs/lab/core.js";
import { cases } from "../docs/lab/catalog.js";
const xs = ledger(JSON.parse(fs.readFileSync("docs/lab/ledger.json")));
const run = (key, changes = {}, data = xs) =>
  cases[key].run(data, { ...defaults(cases[key]), ...changes });
test("ledger keys, intervals and dimensions", () => {
  assert.equal(xs.length, new Set(xs.map((x) => x.id)).size);
  assert(
    xs.every(
      (x) =>
        Object.values(x).every((v) => v !== undefined && v !== null) &&
        feeds.includes(x.feed) &&
        vendors.includes(x.vendor) &&
        x.minute >= 360 &&
        x.minute < 1200 &&
        x.day >= 0 &&
        x.day < 28,
    ),
  );
});
for (const [name, s] of Object.entries(cases))
  test(name + " output grain and deterministic rerun", () => {
    const r = run(name);
    assert(r.rows.some((x) => x.issue));
    assert.equal(r.rows.length, new Set(r.rows.map((x) => x.id)).size);
    assert.deepEqual(run(name).metrics, r.metrics);
  });
test("balanced substitution preserves amount but fails both anti-joins", () => {
  const r = run("pipeline");
  assert.equal(sum(r.tables.packets, "cents"), sum(r.tables.manifest, "cents"));
  assert.equal(r.metrics[3][1], 0);
  assert.equal(r.severity, "Hold");
  assert.equal(r.rows.filter((x) => !x.expected).length, 12);
  assert.equal(r.rows.filter((x) => !x.present).length, 12);
  assert.equal(run("pipeline", { tol: 24 }).severity, "Watch");
});
test("replays counted once and null IDs rejected", () => {
  const r = run("pipeline", { mode: "Duplicates" });
  assert(r.metrics[5][1] !== "0.0%");
  assert.equal(r.metrics[3][1], 0);
  assert(run("pipeline", { mode: "Null key" }).metrics[4][1] > 0);
  assert.equal(run("pipeline", { mode: "Clean" }).severity, "Pass");
});
test("each named packet fault is observable", () => {
  for (const mode of cases.pipeline.controls[0].options.slice(0, -1))
    assert.equal(run("pipeline", { mode }).severity, "Hold", mode);
});
test("one order, two dispatch receipts, one proof", () => {
  const one = xs.filter((x) => x.day === 11).slice(0, 1);
  const r = run("webhook", { severity: 100 }, one);
  assert.equal(r.tables.receipts.length, 6);
  assert.equal(r.rows[0].latest, "En route");
  assert.equal(r.rows[0].canonical, "Delivered");
  assert.equal(
    run("webhook", { severity: 100, window: 90 }, one).rows[0].canonical,
    "En route",
  );
  assert.equal(
    run("webhook", { severity: 100, mode: "Status conflict" }, one).rows[0]
      .canonical,
    "Canceled",
  );
});
test("four Mondays of ten orders, 17 core slots yield 15 usable", () => {
  const small = Array.from({ length: 40 }, (_, i) => ({
    ...xs[0],
    id: i,
    z: 0,
    region: "North",
    day: Math.floor(i / 10) * 7,
    minute: 600,
  }));
  const r = run(
    "capacity",
    { weekday: "Monday", mix: 100, window: "AM", cut: 0, uplift: 0 },
    small,
  );
  assert.deepEqual(
    [r.rows[0].available, r.rows[0].forecast, r.rows[0].cost, r.rows[0].gap],
    [15, 10, 8000, 0],
  );
});
test("capacity waterfall closes and cannot serve beyond demand", () => {
  const r = run("capacity");
  assert.equal(
    sum(r.bridge.slice(0, -1), (x) => x[1]),
    r.bridge.at(-1)[1],
  );
  assert(
    r.rows.every(
      (x) => x.completed <= x.forecast && x.completed <= x.available,
    ),
  );
});
test("alias normalization and review cutoff cannot increase queue", () => {
  const r = run("risk");
  assert(r.rows.every((x) => x.naive >= x.score));
  assert(run("risk", { threshold: 90 }).metrics[0][1] <= r.metrics[0][1]);
  assert.equal(
    sum(r.matrix, (x) => x[1]),
    xs.length,
  );
});
test("South zone, ten miles, second rate version and credits", () => {
  const one = {
    ...xs[0],
    vendor: vendors[0],
    day: 14,
    date: "2025-12-15",
    region: "South",
    miles: 10,
  };
  const charge = run("billing", { error: 0 }, [one]).rows[0];
  assert.equal(charge.expected, 1175);
  assert.equal(charge.variance, 0);
  assert.equal(
    run("billing", { error: 0, version: "Freeze v1" }, [one]).rows[0].variance,
    100,
  );
  const r = run("billing");
  assert(r.rows.some((x) => x.reason === "Credited" && x.variance === 0));
  assert(r.rows.some((x) => x.lines === 0 && x.issue));
});
test("full refund retains variable costs and bridge closes", () => {
  const x = { ...xs[0], sku: 0, miles: 10 };
  const row = run("commerce", { returns: 100, mix: 0, freight: 0 }, [x])
    .rows[0];
  assert.equal(row.net, 0);
  assert.equal(row.contribution, -2911);
  const r = run("commerce");
  assert.equal(
    sum(r.bridge.slice(0, -1), (x) => x[1]),
    r.bridge.at(-1)[1],
  );
});
