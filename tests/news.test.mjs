import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// These two functions don't touch the page, so they can be read straight from the file.
const code = fs.readFileSync("docs/news/news.js", "utf8"), pick = (name) => { const i = code.indexOf(`export function ${name}`); return code.slice(i, code.indexOf("\n}\n", i) + 3).replace("export ", ""); };
const { tally, findAlerts } = new Function(`const WINDOW = 1500, AGAIN = 3600, NEED = 3;${pick("tally")}${pick("findAlerts")};return { tally, findAlerts }`)();
const data = JSON.parse(fs.readFileSync("docs/news/summary.json", "utf8"));
const S = [["A", 2], ["B", 2], ["C", 2], ["", 1], ["", 1], ["", 1], ["", 0]];

test("Validity counts news outlets, never channels or small sites", () => {
  const level = (...s) => tally(s.map((x, i) => [i, x]), S, 99).level;
  assert.deepEqual([level(3, 4, 5, 6), level(0, 3), level(0, 1), level(0, 1, 2)], [1, 2, 2, 3]);
  assert.equal(level(0, 0, 0), 2);
});
test("An alert needs three sources in 25 minutes, and repeats only after an hour", () => {
  const hits = (rows) => findAlerts([rows], S).filter((a) => a.kind === "breaking").map((a) => a.t);
  assert.deepEqual(hits([[0, 0], [60, 3], [120, 4], [180, 5]]), [120]);
  assert.deepEqual(hits([[0, 0], [1600, 3], [3200, 4]]), []);
  assert.deepEqual(hits([[0, 0], [60, 3], [120, 6]]), []);
  assert.deepEqual(hits([[0, 0], [1, 3], [2, 4], [3700, 0], [3701, 3], [3702, 4]]), [2, 3702]);
});
test("The public summary holds only places, times and who reported", () => {
  assert.deepEqual(Object.keys(data), ["recorded", "now", "span", "places", "sources", "reports", "flights"]);
  assert.ok(data.reports.every((r) => r.length === 4 && r.every(Number.isInteger) && r[0] <= data.now));
  assert.ok(data.sources.every(([name, kind]) => (kind === 2) === !!name)); // only news outlets are named
  assert.ok(data.flights.every((f) => f.every((p) => p.length === 3)));
});
test("Public files hold no conflict reports, military tracking or private links", () => {
  for (const f of fs.readdirSync("docs", { recursive: true })) {
    if (!/\.(js|json|html|css|svg)$/.test(f)) continue;
    assert.doesNotMatch(fs.readFileSync(`docs/${f}`, "utf8"), /\b(?:missiles?|airstrikes?|strikes? (?:on|in|reported)|sirens?|explosions?|military|non-allied|houthi|irgc|idf|centcom|t\.me|discord\.com)\b/i, f);
  }
});
