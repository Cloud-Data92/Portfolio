import { playback } from "./systems.js";
import { initTabs } from "./tabs.js";
import { initNetwork } from "./network.js";
import { initPolyBot } from "./polybot.js";
import { initContact } from "./contact.js";
import { initSlotDemo } from "./story.js";
import { initGallery } from "./gallery.js";
import { initMotion } from "./motion.js";
import { shell, read, fail } from "./lab/shell.js";

const initialHash = location.hash;
// These demos moved to the case studies page. Older links still find them.
const moved = ["#billing", "#risk", "#batch", "#operations"];
const forward = () => {
  if (moved.includes(location.hash)) location.replace("cases" + location.hash);
  if (location.hash === "#lab") location.replace("#work");
};
forward();
addEventListener("hashchange", forward);
shell();
initContact(document.querySelector("#inquiry"));
initGallery(document.querySelector("#originals"));
initNetwork(document.querySelector("#network"));
initPolyBot(document.querySelector("#polybot"));
// The map is large, so it loads when a visitor gets close to it.
const monitor = document.querySelector("#monitor-demo");
new IntersectionObserver(async ([entry], watch) => {
  if (!entry.isIntersecting) return;
  watch.disconnect();
  try {
    const { embed } = await import("./monitor/monitor.js");
    await embed(monitor, new URL("monitor/", import.meta.url), { playback, name: "Watchfloor" });
  } catch {
    monitor.parentElement.textContent = "The demo didn’t load. Refresh the page to try again.";
  }
}, { rootMargin: "900px 0px" }).observe(monitor.parentElement);
initTabs(document.querySelector("#pb-notes"));
try {
  initSlotDemo(await read("../slot-map.json", "json"));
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
