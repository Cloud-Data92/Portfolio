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
test("fictional flight replay is bounded and progresses through sample geometry",async()=>{
 const {flightTracks,flightPosition}=await import("../docs/systems.js");
 const t=flightTracks[0];
 assert.deepEqual([flightPosition(t,1).x,flightPosition(t,1).y],t.start);
 assert.equal(flightPosition(t,12).x,t.end[0]);
 assert.ok(Math.abs(flightPosition(t,12).y-t.end[1])<.001);
 assert.equal(flightPosition(t,99).x,t.end[0]);
 assert.notEqual(flightPosition(t,4).x,flightPosition(t,5).x);
});
