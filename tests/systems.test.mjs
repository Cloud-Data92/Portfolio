import test from "node:test";
import assert from "node:assert/strict";
import {
  flightReading,
  marketEvents,
  marketState,
  newsEvents,
  newsState,
} from "../docs/replays.js";
test("market replay excludes duplicate and late events from accepted state", () => {
  const r = marketState(12);
  assert.equal(r.rows.length, 12);
  assert.equal(r.accepted.length, 10);
  assert.equal(r.duplicates, 1);
  assert.equal(r.late, 1);
  assert.equal(marketState(5).accepted.length, 4);
  assert.equal(marketState(8).accepted.length, 6);
  assert.equal(r.accepted.at(-1).value, 102.4);
});
test("public-news replay deduplicates story keys and suppresses stale reports", () => {
  const rows = newsState(8);
  assert.equal(rows.filter((r) => r.status === "Preview").length, 4);
  assert.equal(rows.filter((r) => r.status === "Duplicate").length, 2);
  assert.equal(rows.filter((r) => r.status === "Stale").length, 1);
  assert.equal(newsState(4).filter((r) => r.status === "Preview").length, 3);
});
test("fictional flight replay is bounded and progresses through sample geometry", async () => {
  const { flightTracks, flightPosition } = await import("../docs/replays.js");
  const t = flightTracks[0];
  assert.deepEqual([flightPosition(t, 1).x, flightPosition(t, 1).y], t.start);
  assert.equal(flightPosition(t, 12).x, t.end[0]);
  assert.ok(Math.abs(flightPosition(t, 12).y - t.end[1]) < 0.001);
  assert.equal(flightPosition(t, 99).x, t.end[0]);
  assert.notEqual(flightPosition(t, 4).x, flightPosition(t, 5).x);
});
test("each receipt has one disposition and seeking produces identical state", () => {
  assert.equal(marketEvents.length, 36);
  for (let n = 1; n <= marketEvents.length; n++) {
    const { rows, accepted, queue, duplicates, late } = marketState(n);
    assert.equal(
      rows.length,
      accepted.length + queue.length + duplicates + late,
    );
    assert.equal(new Set(accepted.map((r) => r.id)).size, accepted.length);
    assert.ok(accepted.every((r) => r.written <= n && r.tick <= r.written));
    assert.ok(queue.every((r) => r.written === undefined));
  }
  const backlog = marketState(16);
  assert.deepEqual(
    backlog.queue.map((r) => r.tick),
    [14, 15, 16],
  );
  assert.equal(marketState(19).queue.length, 0);
  const end = marketState(36);
  assert.deepEqual(
    [end.accepted.length, end.duplicates, end.late, end.queue.length],
    [30, 3, 3, 0],
  );
  assert.deepEqual(marketState(16), backlog);
});
test("RSS and JSON headlines normalize before duplicate checks and source cooldowns", () => {
  const rows = newsState(newsEvents.length);
  assert.equal(rows[0].key, rows[2].key);
  assert.notEqual(rows[0].source, rows[2].source);
  assert.equal(rows[2].status, "Duplicate");
  assert.equal(rows[4].status, "Throttled");
  assert.equal(rows[6].status, "Stale");
  assert.equal(rows[6].at - rows[6].published, 95);
  assert.deepEqual(
    ["Preview", "Stale", "Duplicate", "Throttled"].map(
      (s) => rows.filter((r) => r.status === s).length,
    ),
    [10, 1, 3, 2],
  );
  for (const row of rows) assert.deepEqual(newsState(row.tick).at(-1), row);
});
test("all civilian observations share timestamps, and flight phases match recorded heights", () => {
  for (let n = 1; n <= 12; n++) {
    const time = flightReading(0, n).time;
    for (let i = 0; i < 3; i++) {
      const r = flightReading(i, n);
      assert.equal(r.time, time);
      if (n === 1) continue;
      const diff = r.height - flightReading(i, n - 1).height;
      assert.equal(
        r.phase,
        diff > 0 ? "Climbing" : diff < 0 ? "Descending" : "Level",
      );
    }
  }
});
