import { initMotion } from "./motion.js";
import { shell, read, fail, tableau } from "./lab/shell.js";
import {
  dashboards,
  dashboardURL,
  dashboardLinks,
  related,
} from "./lab/links.js";
import { ledger, defaults } from "./lab/core.js";
import { cases } from "./lab/catalog.js";
import { preview } from "./lab/plots.js";
shell();
document.querySelector("#originals").innerHTML = Object.entries(dashboards)
  .map(
    ([id, [title, , image]]) =>
      `<a class="workbook" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer"><img src="assets/${image}.png" loading="lazy" width="1600" height="1200" alt=""><span>${title} ↗</span></a>`,
  )
  .join("");
document.querySelector("#tableau-profile").href = tableau;
try {
  const data = ledger(await read("ledger.json", "json"));
  document.querySelector("#cases").innerHTML = Object.entries(cases)
    .map(([key, s], i) => {
      const r = s.run(data, defaults(s));
      return `<article class="case"><a class="case-body" href="lab/?case=${key}"><div class="casehead"><span class="num">0${i + 1}</span><h3>${s.name}</h3><span class="go">↗</span></div><p>${s.question}</p><div class="visual">${preview(key, r)}</div><strong>${r.correct}</strong><small>${s.stack}</small></a>${related[key] ? `<div class="vizlinks"><b>Tableau</b>${dashboardLinks(key)}</div>` : ""}</article>`;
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
openStudy();
window.addEventListener("hashchange", openStudy);

initMotion();
