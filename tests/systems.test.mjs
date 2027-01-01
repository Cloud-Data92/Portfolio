import test from "node:test";
import assert from "node:assert/strict";
import {
  MAP,
  flightTracks,
  flightAt,
  flightHeight,
  flightPhase,
  setWriter,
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
test("fictional flights enter and leave beyond the frame, so the loop never jumps", () => {
  const outside = ([x, y]) => x < 0 || x > MAP.width || y < 0 || y > MAP.height;
  for (const track of flightTracks) {
    assert.match(track.id, /^DEMO \d\d$/);
    assert.ok(outside(track.path[0]) && outside(track.path.at(-1)));
    const start = flightAt(track, -track.offset);
    assert.ok(Math.hypot(start.x - track.path[0][0], start.y - track.path[0][1]) < 0.01);
    assert.deepEqual(flightAt(track, 0.25), flightAt(track, 1.25));
  }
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
test("altitude stays within the sample range and matches the stated phase", () => {
  for (const track of flightTracks)
    for (let n = 1; n < 50; n++) {
      const t = n / 50;
      const height = flightHeight(track, t);
      assert.ok(height >= Math.min(...track.climb) && height <= Math.max(...track.climb));
      const change = flightHeight(track, t + 0.02) - flightHeight(track, t - 0.02);
      assert.equal(
        flightPhase(track, t),
        change > 25 ? "Climbing" : change < -25 ? "Descending" : "Level",
      );
    }
});

test("writer overrides preserve past receipts and drain the queue in order", () => {
  const held = setWriter(new Map(), 1, false);
  const recovered = setWriter(held, 7, true);
  assert.equal(marketState(6, held).accepted.length, 0);
  assert.deepEqual(marketState(6, recovered), marketState(6, held));
  const next = marketState(7, recovered);
  assert.deepEqual(
    next.accepted.map((r) => r.tick),
    [1, 2],
  );
  assert.equal(next.queue.length, 4);
  assert.equal(marketState(16).p95, 430);
  assert.equal(marketState(36).p95, 430);
  assert.equal(marketState(36, recovered).accepted.length, 30);
  assert.equal(marketState(36, held).queue.length, 30);
  assert.equal(marketState(36, held).late, 3);
  assert.equal(marketState(36, held).duplicates, 3);
});
test("at least two fictional flights stay on the map and none overlap", () => {
  for (let k = 0; k < 400; k++) {
    const shown = flightTracks
      .map((track) => flightAt(track, k / 400))
      .filter((p) => p.x > 0 && p.x < MAP.width && p.y > 0 && p.y < MAP.height);
    assert.ok(shown.length >= 2);
    for (const [i, p] of shown.entries())
      for (const q of shown.slice(i + 1))
        assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 60);
  }
});

import { alertView, alertReason } from "../docs/systems.js";
test("the alert feed posts a story only after its check, and never posts a held story", () => {
  let previous = 0;
  const { last } = alertView(0);
  assert.equal(last, newsEvents.length * 3 - 1);
  for (let step = 0; step <= last; step++) {
    const { beat, current, sent, rows } = alertView(step);
    assert.ok(sent.every((row) => row.status === "Preview"));
    if (beat < 2) assert.ok(!sent.includes(current));
    assert.ok(sent.length >= previous);
    previous = sent.length;
    if (current.status !== "Preview") assert.match(alertReason(current, rows), /Held back/);
  }
  assert.equal(previous, 10);
  const repeat = alertView(2 * 3 + 2);
  assert.equal(alertReason(repeat.current, repeat.rows), "Same story as 09:02:00. Held back.");
});
