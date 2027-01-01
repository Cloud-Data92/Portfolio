import test from "node:test";
import assert from "node:assert/strict";
import {
  MAP,
  SIDES,
  regions,
  flightAt,
  flightHeight,
  flightPhase,
  setWriter,
  marketEvents,
  marketState,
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
test("fictional flights enter and leave beyond the frame, so the loop never jumps", () => {
  const outside = ([x, y]) => x < 0 || x > MAP.width || y < 0 || y > MAP.height;
  assert.equal(regions.length, 4);
  for (const { tracks } of regions) {
    assert.ok(Object.keys(SIDES).every((side) => tracks.some((t) => t.side === side)));
    for (const track of tracks) {
      assert.match(track.id, /^SIM \d\d$/);
      assert.ok(outside(track.path[0]) && outside(track.path.at(-1)));
      const a = flightAt(track, 0.25),
        b = flightAt(track, 1.25);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.01);
    }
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
test("altitude stays within the sample range and matches the stated phase", () => {
  for (const track of regions.flatMap((r) => r.tracks))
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
test("every region keeps at least two flights in view, and none overlap", () => {
  for (const { tracks } of regions)
    for (let k = 0; k < 400; k++) {
      const shown = tracks
        .map((track) => flightAt(track, k / 400))
        .filter((p) => p.x > 40 && p.x < 640 && p.y > 0 && p.y < 320);
      assert.ok(shown.length >= 2);
      for (const [i, p] of shown.entries())
        for (const q of shown.slice(i + 1))
          assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 60);
    }
});

import { LIMITS, SHAPE, WORLD, review, similarity, stories, view } from "../docs/newsroom.js";
test("News checks run in order, and each story gets one result", () => {
  const all = review(stories.length);
  assert.equal(all.length, stories.length);
  // Reviewing fewer stories never changes an earlier result.
  for (let n = 1; n <= stories.length; n++)
    assert.deepEqual(review(n), all.slice(0, n));
  let last = null;
  for (const r of all) {
    if (r.result === "Too old") assert.ok(r.age > LIMITS.age);
    if (r.result === "Repeat") assert.ok(r.closest.match >= LIMITS.match);
    if (r.result === "Logged only") assert.ok(r.score < 2);
    if (r.result === "Too soon") assert.ok(r.at - last < LIMITS.wait[r.level]);
    if (r.result === "Sent") {
      assert.ok(r.age <= LIMITS.age && r.closest.match < LIMITS.match && r.score >= 2);
      if (last !== null) assert.ok(r.at - last >= LIMITS.wait[r.level]);
      last = r.at;
    }
  }
  const results = new Set(all.map((r) => r.result));
  assert.deepEqual(
    [...results].sort(),
    ["Logged only", "Repeat", "Sent", "Too old", "Too soon"],
  );
});
test("Title matching ignores filler words and stays between 0 and 1", () => {
  assert.equal(similarity("Felt across islands", "Felt across the islands"), 1);
  assert.equal(similarity("Coffee prices", "Solar farm"), 0);
  assert.ok(stories.every((s) => s.x > 0 && s.x < 900 && s.y > 0 && s.y < WORLD.h));
});
test("The news map keeps every story of an area inside its close-up", () => {
  for (const s of stories) {
    const v = view(s),
      h = v.w * SHAPE,
      edge = v.w * 0.12;
    assert.ok(v.x >= 0 && v.y >= 0 && v.x + v.w <= WORLD.w && v.y + h <= WORLD.h + 1e-9);
    for (const o of stories.filter((o) => o.region === s.region))
      assert.ok(o.x > v.x + edge && o.x < v.x + v.w - edge && o.y > v.y + 20 && o.y < v.y + h - 20);
  }
});
