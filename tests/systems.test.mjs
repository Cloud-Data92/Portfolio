import test from "node:test";
import assert from "node:assert/strict";
import { marketEvents, marketState, newsEvents, newsState } from "../docs/systems.js";
test("market replay excludes duplicate and late events from accepted state",()=>{
 const r=marketState(marketEvents.length);
 assert.equal(r.rows.length,12);assert.equal(r.accepted.length,10);assert.equal(r.duplicates,1);assert.equal(r.late,1);
 assert.equal(marketState(5).accepted.length,4);assert.equal(marketState(8).accepted.length,6);
 assert.equal(r.accepted.at(-1)[0],102.4);
});
test("public-news replay deduplicates story keys and suppresses stale reports",()=>{
 const rows=newsState(newsEvents.length);
 assert.equal(rows.filter(r=>r.status==="Preview").length,5);
 assert.equal(rows.filter(r=>r.status==="Duplicate").length,2);
 assert.equal(rows.filter(r=>r.status==="Stale").length,1);
 assert.equal(newsState(4).filter(r=>r.status==="Preview").length,3);
});
