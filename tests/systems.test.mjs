import test from "node:test";
import assert from "node:assert/strict";
import {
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
