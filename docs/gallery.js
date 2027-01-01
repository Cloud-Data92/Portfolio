import { dashboards, dashboardURL } from "./lab/links.js";

// These findings describe the published Tableau fixtures, independent of the lab controls.
export const findings = {
  pipeline: [
    "Data quality",
    "Ten records were wrong despite matching totals.",
    "In this separate Tableau dataset, the December 12 Orders load has five missing IDs and five unexpected ones.",
  ],
  contribution: [
    "Unit economics",
    "Sales rose 13.3% while contribution fell $8,968.",
    "Follow the Q4 waterfall, then adjust the Marketplace fee to see which products absorb the cost.",
  ],
  commerce: [
    "Commerce",
    "Higher sales came with a thinner margin.",
    "Switch from net sales to gross margin and compare Marketplace with the other channels.",
  ],
  delivery: [
    "Carrier performance",
    "A 91.34% network average hid a local gap.",
    "Select Carrier C on the West Side. Just 74.98% of its deliveries arrived on time there.",
  ],
  map: [
    "Geographic analysis",
    "The Near West Side had the highest late rate at 19.7%.",
    "Select a Chicago community to inspect its delivery volume and late rate together.",
  ],
};
export function initGallery(container) {
  const items = Object.entries(dashboards);
  container.setAttribute("role", "region");
  container.setAttribute("aria-label", "Tableau workbook previews");
  container.setAttribute("aria-roledescription", "carousel");
  container.innerHTML = `<div class="gallery-menu">
 <div class="transport">
 <button class="playback" type="button"></button>
 <span class="position"></span>
 <button class="prev" aria-label="Previous dashboard">←</button>
 <button class="next" aria-label="Next dashboard">→</button>
 </div>
 <div class="gallery-picker" role="group" aria-label="Choose a dashboard preview">
 ${items.map(([id, [title]], i) => `<button type="button" aria-pressed="${i === 0}" aria-controls="featured-workbook"><span class="gallery-number">0${i + 1}</span>${title}<span aria-hidden="true">→</span></button>`).join("")}
 </div>
 <div class="gallery-copy" aria-live="off" aria-atomic="true">
 ${items
   .map(([id]) => {
     const [category, finding, instruction] = findings[id];
     return `<div><small>${category}</small><h3>${finding}</h3><p>${instruction}</p></div>`;
   })
   .join("")}</div>
 <a class="btn gallery-open" target="_blank" rel="noopener noreferrer">Open in Tableau <span>↗</span></a>
 </div>
 <div id="featured-workbook"><div class="progress" aria-hidden="true"></div>
 ${items.map(([id, [title, , img]], i) => `<a class="workbook" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer" ${i ? "hidden" : ""}><img loading="lazy" width="1600" height="1200" src="assets/${img}.png" alt="Open ${title} on Tableau Public"></a>`).join("")}
 </div>`;
  const buttons = [...container.querySelectorAll(".gallery-picker button")];
  const previews = container.querySelectorAll(".workbook");
  const open = container.querySelector(".gallery-open");
  const copy = container.querySelector(".gallery-copy");
  const playback = container.querySelector(".playback");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const panel = container.querySelector("#featured-workbook");
  const interval = 6200;
  let current = 0,
    visible = false,
    hovering = false,
    paused = true;
  let timer, progress;

  function schedule() {
    clearTimeout(timer);
    progress?.cancel();
    playback.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="${paused ? "M2 1L11 6L2 11Z" : "M2 1H5V11H2ZM7 1H10V11H7Z"}"/></svg> ${paused ? "Play" : "Pause"}`;
    playback.setAttribute(
      "aria-label",
      paused ? "Play slideshow" : "Pause slideshow",
    );
    copy.setAttribute("aria-live", paused ? "polite" : "off");
    if (paused || hovering || !visible || document.hidden) return;
    // Only warm the next local screenshot. The workbooks open on demand.
    previews[(current + 1) % items.length].querySelector("img").loading =
      "eager";
    if (!reduced.matches) {
      progress = container
        .querySelector(".progress")
        .animate?.([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
          duration: interval,
          easing: "linear",
          fill: "forwards",
        });
    }
    timer = setTimeout(() => {
      select(current + 1);
      if (current === items.length - 1) stop();
    }, interval);
  }
  function stop() {
    paused = true;
    schedule();
  }
  function select(index, manual = false) {
    if (manual) stop();
    current = (index + items.length) % items.length;
    const [id, [title]] = items[current];
    buttons.forEach((button, n) => {
      button.setAttribute("aria-pressed", String(n === current));
      previews[n].hidden = n !== current;
      copy.children[n].setAttribute("aria-hidden", String(n !== current));
    });
    container.querySelector(".position").textContent =
      current + 1 + " / " + items.length;
    open.href = dashboardURL(id);
    open.setAttribute(
      "aria-label",
      "Open in Tableau · " + title + " (new tab)",
    );
    schedule();
  }
  container.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") {
      hovering = true;
      schedule();
    }
  });
  container.addEventListener("pointerleave", () => {
    hovering = false;
    schedule();
  });
  container.addEventListener("focusin", (e) => {
    // Pointer focus on the transport must not invert a pending pause click.
    if (e.target !== playback || e.target.matches(":focus-visible")) stop();
  });
  container.addEventListener("pointerdown", (e) => {
    if (!playback.contains(e.target)) stop();
  });
  playback.onclick = () => {
    paused = !paused;
    hovering = false; // Explicit Play overrides hover until the pointer re-enters.
    schedule();
  };
  container.querySelector(".prev").onclick = () => select(current - 1, true);
  container.querySelector(".next").onclick = () => select(current + 1, true);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", stop);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.5;
        schedule();
      },
      { threshold: [0, 0.5] },
    ).observe(panel);
  } else {
    paused = true;
    visible = true;
  }
  buttons.forEach((button, i) => {
    button.onclick = () => select(i, true);
    button.onkeydown = (e) => {
      const n = buttons.length;
      const next = {
        ArrowDown: (i + 1) % n,
        ArrowRight: (i + 1) % n,
        ArrowUp: (i + n - 1) % n,
        ArrowLeft: (i + n - 1) % n,
        Home: 0,
        End: n - 1,
      }[e.key];
      if (!Number.isInteger(next)) return;
      e.preventDefault();
      buttons[next].focus();
      select(next, true);
    };
  });
  select(0);
}
