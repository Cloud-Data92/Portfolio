const original = [
  [
    "pipeline-health",
    "Can a balanced batch still be wrong?",
    "https://public.tableau.com/app/profile/matthew.cicco/viz/Pipelinehealth/Pipelinehealth",
  ],
  ["delivery-status", "When the last scan is wrong", ""],
  [
    "contribution-margin",
    "Which growth paid for itself?",
    "https://public.tableau.com/app/profile/matthew.cicco/viz/Contributionmargin_17986000727950/Contributionmargin",
  ],
  [
    "commerce-margin",
    "What did growth cost in margin?",
    "https://public.tableau.com/app/profile/matthew.cicco/viz/E-commerceperformance_17985954725420/E-commerceperformance",
  ],
  ["trade-log", "Can the trade log be trusted?", ""],
  [
    "delivery-map",
    "Where did service slip?",
    "https://public.tableau.com/app/profile/matthew.cicco/viz/Last-miledelivery/Communityheatmap",
  ],
];
import { shell, git, read, fail } from "./lab/shell.js";
import { ledger, defaults } from "./lab/core.js";
import { cases } from "./lab/catalog.js";
import { preview } from "./lab/plots.js";
shell();
document.querySelector("#originals").innerHTML = original
  .map(
    ([key, title, url]) =>
      `<div><b>${title}</b><div class="links">${url ? `<a href="${url}">Tableau ↗</a>` : ""}<a href="${git}/tree/main/${key}">${key} ↗</a></div></div>`,
  )
  .join("");
try {
  const data = ledger(await read("ledger.json", "json"));
  document.querySelector("#cases").innerHTML = Object.entries(cases)
    .map(([key, s], i) => {
      const r = s.run(data, defaults(s));
      return `<a class="case" href="lab/?case=${key}"><div class="casehead"><span class="num">0${i + 1}</span><h3>${s.name}</h3><span class="go">↗</span></div><p>${s.question}</p><div class="visual">${preview(key, r)}</div><strong>${r.correct}</strong><small>${s.stack}</small></a>`;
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
