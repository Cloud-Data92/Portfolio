import { shell, read, fail } from "./lab/shell.js";
import { ledger, defaults } from "./lab/core.js";
import { cases } from "./lab/catalog.js";
import { initCases } from "./story.js";

shell("./");
try {
  initCases(ledger(await read("ledger.json", "json")), cases, defaults);
} catch (e) {
  fail(e);
}
// The demos change the page height, so restore a linked section afterwards.
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
document.body.classList.add("ready");
