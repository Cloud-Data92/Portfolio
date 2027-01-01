import { initFlights, initAlerts } from "./systems.js";
import { initNetwork } from "./network.js";
import { initPolyBot } from "./polybot.js";
import { initContact } from "./contact.js";
import { initWork } from "./story.js";
import { initGallery, findings } from "./gallery.js";
import { initMotion } from "./motion.js";
import { shell, read, fail, tableau } from "./lab/shell.js";
import { dashboards, dashboardURL } from "./lab/links.js";
import { ledger, defaults } from "./lab/core.js";
import { cases } from "./lab/catalog.js";

const initialHash = location.hash;
shell();
initContact(document.querySelector("#inquiry"));
initGallery(document.querySelector("#originals"));
document.querySelector("#tableau-overview").innerHTML = [
  "contribution",
  "map",
  "commerce",
]
  .map((id) => {
    const [title, , image] = dashboards[id];
    return `<a class="tableau-overview-card" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer">
      <img src="assets/${image}.png" alt="" width="1600" height="1200" loading="lazy">
      <span><small>${title}</small><b>${findings[id][1]}</b><span aria-hidden="true">↗</span></span>
    </a>`;
  })
  .join("");
initNetwork(document.querySelector("#network"));
initPolyBot(document.querySelector("#polybot"));
initFlights(document.querySelector("#aviation-demo"));
initAlerts(document.querySelector("#news-demo"));
document.querySelector("#tableau-profile").href = tableau;
try {
  const [rows, map] = await Promise.all([
    read("ledger.json", "json"),
    read("../slot-map.json", "json"),
  ]);
  initWork(ledger(rows), cases, defaults, map);
} catch (e) {
  fail(e);
}
// Reveal the enclosing disclosure when a saved link points inside it.
function openStudy() {
  const target = document.getElementById(location.hash.slice(1));
  const fold = target?.closest("details");
  if (fold) {
    for (
      let parent = fold;
      parent;
      parent = parent.parentElement.closest("details")
    )
      parent.open = true;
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
