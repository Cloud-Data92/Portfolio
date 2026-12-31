import { initSystems } from "./systems.js";
import { initProjects } from "./projects.js";
import { initContact } from "./contact.js";
import { initStory } from "./story.js";
import { initGallery } from "./gallery.js";
import { initMotion } from "./motion.js";
import { shell, read, fail, tableau } from "./lab/shell.js";
import { dashboardLinks, related, dashboards, dashboardURL } from "./lab/links.js";
import { ledger, defaults } from "./lab/core.js";
import { cases } from "./lab/catalog.js";
import { preview } from "./lab/plots.js";
const initialHash = location.hash;
shell();
initContact(document.querySelector("#inquiry"));
initGallery(document.querySelector("#originals"));
document.querySelector("#tableau-overview").innerHTML = Object.entries(dashboards)
  .map(([id, [title, , img]], i) => `<a class="tableau-overview-card" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer"><img src="assets/${img}.png" alt="" width="1600" height="1200" loading="lazy"><span><small>0${i + 1} / WORKBOOK</small><b>${title}</b><span aria-hidden="true">↗</span></span></a>`).join("");
initProjects().catch(console.error);
initSystems();
document.querySelector("#tableau-profile").href = tableau;
try {
  const data = ledger(await read("ledger.json", "json"));
  document.querySelector("#cases").innerHTML = Object.entries(cases)
    .map(([key, s], i) => {
      const r = s.run(data, defaults(s));
      if (key === "pipeline")
        initStory(document.querySelector("#batch"), r.rows);
      return `<article class="case"><a class="case-body" href="lab/?case=${key}"><div class="casehead"><span class="num">0${i + 1}</span><h3>${s.name}</h3><span class="go">↗</span></div><p>${s.question}</p><div class="visual">${preview(key, r)}</div><strong>${r.correct}</strong><small>${s.stack}</small></a>${related[key] ? `<div class="vizlinks"><b>Tableau</b>${dashboardLinks(key)}</div>` : key === "risk" ? '<div class="vizlinks"><a href="lab/triage.html">Try transaction triage →</a></div>' : ""}</article>`;
    })
    .join("");
} catch (e) {
  fail(e);
}
document
  .querySelector("#cases")
  .children[2]?.insertAdjacentHTML(
    "afterend",
    '<a class="warehouse" href="lab/?case=warehouse"><span class="num">SQL</span><b>Warehouse replay</b><span>Trace a failed load from raw events to a corrected dashboard.</span><strong>Run walkthrough →</strong></a>',
  );
function openStudy() {
  if (["#trade-log", "#delivery-status"].includes(location.hash)) {
    document.querySelector("#archive-notes").open = true;
    document.getElementById(location.hash.slice(1)).scrollIntoView();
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
