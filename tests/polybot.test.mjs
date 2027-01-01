import test from "node:test";
import assert from "node:assert/strict";
import { buildRound } from "../docs/polybot.js";

test("The twelve illustrative rounds reproduce the supplied outcomes and stop at five minutes", () => {
  for (const [mode, seeds, expected] of [
    [
      "own",
      [1, 4, 147, 10, 7, 73],
      ["Won", "Lost", "Skipped", "Won", "Sold early", "Lost"],
    ],
    [
      "copy",
      [6, 17, 12, 30, 38, 31],
      ["Won", "Skipped", "Lost", "Won", "Lost", "Skipped"],
    ],
  ]) {
    seeds.forEach((seed, i) => {
      const round = buildRound(mode, seed);
      assert.deepEqual(round, buildRound(mode, seed));
      assert.equal(round.o, expected[i]);
      assert.equal(round.ev.at(-1).t, 300);
      assert.equal(round.ev.at(-1).k, "end");
      for (const series of [round.q, round.b]) {
        assert.equal(series.length, 301);
        assert(series.every((x) => x >= 0 && x <= 1));
      }
    });
  }
});
