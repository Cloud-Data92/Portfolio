import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ledger } from "../docs/lab/core.js";
import { transactions, assess } from "../docs/lab/triage-model.js";
import { fieldError } from "../docs/contact.js";
const data = ledger(JSON.parse(fs.readFileSync("docs/lab/ledger.json")));
const examples = transactions(data);
test("Illustrative transactions reproduce from shared ledger seeds", () => {
  assert.deepEqual(examples, transactions(data));
  assert.deepEqual(
    examples.map((x) => assess(x, 60).score),
    [65, 60, 25, null, 75, 0],
  );
  assert.equal(examples.filter((x) => assess(x, 60).review).length, 3);
});
test("Threshold is inclusive and changes only routing", () => {
  const tx = examples[1];
  assert.equal(assess(tx, 60).review, true);
  assert.equal(assess(tx, 65).review, false);
  assert.equal(assess(tx, 65).score, 60);
  assert.equal(assess(examples[4], 75).score, 75);
});
test("A receipt replay cannot add velocity points", () => {
  const r = assess(examples[2], 60);
  assert.equal(r.duplicates, 2);
  assert.equal(r.count, 1);
  assert.equal(r.review, false);
  assert.equal(r.score, assess({ ...examples[2], receipts: ["f"] }, 60).score);
});
test("A missing key is routed to repair even at the lowest threshold", () => {
  for (const key of [null, "", "   ", undefined]) {
    const r = assess({ ...examples[3], receipts: ["a", "b", "c", key] }, 5);
    assert.equal(r.score, null);
    assert.equal(r.review, false);
    assert.equal(r.route, "Repair ID");
  }
});
test("Contact fields reject blank input, malformed email and allow optional fields", () => {
  for (const key of ["name", "message", "email"])
    assert.ok(fieldError(key, "  "));
  for (const key of ["organization", "subject"])
    assert.equal(fieldError(key, ""), "");
  assert.ok(fieldError("email", "hello@"));
  assert.ok(fieldError("email", "a@example.org\nextra"));
  assert.equal(fieldError("email", "ana+project@example.org"), "");
});
