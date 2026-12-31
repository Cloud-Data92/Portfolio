import { dashboards, dashboardURL } from "./lab/links.js";

// These findings describe the published Tableau fixtures, independent of the lab controls.
const findings = {
  pipeline: [
    "Data quality",
    "Matching totals hid ten wrong records.",
    "Choose the December 12 Orders load to see five missing IDs and five unexpected ones.",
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
    "Where do deliveries run late?",
    "Select a Chicago community to inspect its delivery volume and late rate together.",
  ],
};
export function initGallery(container) {
  const items = Object.entries(dashboards);
  container.innerHTML = `<div class="gallery-menu">
 <div class="gallery-picker" role="group" aria-label="Choose a dashboard preview">
 ${items.map(([id, [title]], i) => `<button type="button" aria-pressed="${i === 0}" aria-controls="featured-workbook"><span class="gallery-number">0${i + 1}</span>${title}<span aria-hidden="true">→</span></button>`).join("")}
 </div>
 <div class="gallery-copy" aria-live="polite" aria-atomic="true"></div>
 <a class="btn gallery-open" target="_blank" rel="noopener noreferrer">Open in Tableau <span>↗</span></a>
 </div>
 <div id="featured-workbook">
 ${items.map(([id, [title, , img]], i) => `<a class="workbook" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer" ${i ? "hidden" : ""}><img loading="lazy" width="1600" height="1200" src="assets/${img}.png" alt="Open ${title} on Tableau Public"></a>`).join("")}
 </div>`;
  const buttons = [...container.querySelectorAll("button")];
  const previews = container.querySelectorAll(".workbook");
  const open = container.querySelector(".gallery-open");
  function select(i) {
    const [id, [title]] = items[i];
    const [category, finding, instruction] = findings[id];
    buttons.forEach((button, n) => {
      button.setAttribute("aria-pressed", String(n === i));
      previews[n].hidden = n !== i;
    });
    container.querySelector(".gallery-copy").innerHTML =
      `<small>${category}</small><h3>${finding}</h3><p>${instruction}</p>`;
    open.href = dashboardURL(id);
    open.setAttribute(
      "aria-label",
      "Open in Tableau · " + title + " (new tab)",
    );
  }
  buttons.forEach((button, i) => {
    button.onclick = () => select(i);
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
      select(next);
    };
  });
  select(0);
}
