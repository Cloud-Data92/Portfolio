import { initSystems } from "./systems.js";
import { initPolyBot } from "./polybot.js";
import { initContact } from "./contact.js";
import { initStory } from "./story.js";
import { initGallery, findings } from "./gallery.js";
import { initMotion } from "./motion.js";
import { shell, read, fail, tableau } from "./lab/shell.js";
import { dashboardLinks, related, dashboards, dashboardURL } from "./lab/links.js";
import { ledger, defaults } from "./lab/core.js";
import { cases } from "./lab/catalog.js";
import { preview } from "./lab/plots.js";
const initialHash = location.hash;
// Career examples describe the work. All displayed chart values come from the lab.
const experience = {
  billing: "I audited invoices against delivery records and found six months of incorrect charges. The review led to a one-time recovery of about $500K.",
  capacity: "I compared historical demand with market coverage and rolled out a nationwide system for planning capacity by time slot.",
  risk: "I chose potential fraud indicators, challenged false positives and corrected driver matching. The score was designed to flag cases for human review.",
  webhook: "I defined reporting requirements, helped design a BigQuery webhook table and checked incoming events against source records.",
};
shell();
initContact(document.querySelector("#inquiry"));
initGallery(document.querySelector("#originals"));
document.querySelector("#tableau-overview").innerHTML = ["contribution", "map", "commerce"]
  .map((id) => {
    const [title, , image] = dashboards[id];
    return `<a class="tableau-overview-card" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer">
      <img src="assets/${image}.png" alt="" width="1600" height="1200" loading="lazy">
      <span><small>${title}</small><b>${findings[id][1]}</b><span aria-hidden="true">↗</span></span>
    </a>`;
  }).join("");
initPolyBot(document.querySelector("#polybot"));
initSystems();
document.querySelector("#tableau-profile").href = tableau;
try {
  const data = ledger(await read("ledger.json", "json"));
  const featured = ["billing", "capacity", "risk"];
  const other = Object.keys(cases).filter((key) => !featured.includes(key));
  function renderCases(id, keys, offset) {
    document.getElementById(id).innerHTML = keys.map((key, i) => {
      const s = cases[key];
      const r = s.run(data, defaults(s));
      if (key === "pipeline")
        initStory(document.querySelector("#batch"), r.rows);
      return `<article class="case"><a class="case-body" href="lab/?case=${key}"><div class="casehead"><span class="num">0${offset + i + 1}</span><h3>${s.name}</h3><span class="go">↗</span></div>${experience[key] ? `<p class="case-work"><b>What I did at work</b>${experience[key]}</p>` : ""}<p class="case-demo"><b>What this demo shows · Synthetic</b>${s.question}</p><div class="visual">${preview(key, r)}</div><strong>${r.correct}</strong><small>${s.stack}</small></a>${related[key] ? `<div class="vizlinks"><b>Tableau</b>${dashboardLinks(key)}</div>` : key === "risk" ? '<div class="vizlinks"><a href="lab/triage.html">Try transaction triage →</a></div>' : key === "webhook" ? '<div class="vizlinks"><a href="#batch">Trace event lineage →</a></div>' : key === "billing" ? '<div class="vizlinks"><a href="lineage.html#billing">How charges are matched →</a></div>' : ""}</article>`;
    })
    .join("");
  }
  renderCases("cases", featured, 0);
  renderCases("supporting-cases", other, featured.length);
} catch (e) {
  fail(e);
}
// Reveal the enclosing disclosure when a saved link points inside it.
function openStudy() {
  const target = document.getElementById(location.hash.slice(1));
  const fold = target?.closest("details");
  if (fold) {
    for (let parent = fold; parent; parent = parent.parentElement.closest("details")) parent.open = true;
    target.scrollIntoView({ behavior: "instant" });
  }
}
window.addEventListener("hashchange", openStudy);
openStudy();

// Deep links may resolve before the ledger and local font finish expanding
// the page. Restore the intended section once without animating past it.
await document.fonts.ready;
if (
  initialHash &&
  location.hash === initialHash &&
  performance.getEntriesByType("navigation")[0]?.type !== "back_forward"
) {
  document
    .getElementById(initialHash.slice(1))
    ?.scrollIntoView({ behavior: "instant" });
}
initMotion();
document.body.classList.add("ready");
