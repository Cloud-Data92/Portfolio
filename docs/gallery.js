import { dashboards, dashboardURL } from "./lab/links.js";
import { icon } from "./icons.js";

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
const order = ["pipeline", "commerce", "contribution", "delivery", "map"];
const HOLD = 6000; // time on each dashboard while the showcase plays
// One showcase: the delivery slot demo first, then the Tableau dashboards. It
// plays by itself on screen and stops as soon as a visitor takes over.
// Dashboards load live once the mouse reaches the showcase or a visitor opens
// one. Tableau keeps sideways swipes for itself, so a clear veil covers each live
// view. An opening in the veil follows the mouse, which lets Tableau feel every
// hover and click. When the mouse rests it closes, and swipes move the row again.
const OPENING = 70, // pixels from the mouse to each side of the opening
  REST = 1500; // stillness before the veil closes
export function initGallery(container) {
  const still = matchMedia("(prefers-reduced-motion: reduce)"),
    wide = matchMedia("(min-width: 1001px)"),
    // Touch screens open dashboards in Tableau, which fits them to the device.
    large = matchMedia("(min-width: 741px) and (hover: hover) and (pointer: fine)"),
    mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const slots = container.querySelector(".slots-card"),
    tour = container.querySelector("#slot-demo");
  container.insertAdjacentHTML(
    "beforeend",
    `<span id="tableau"></span><div class="stage-track" tabindex="0" role="region" aria-label="Dashboards. Swipe or use the arrow keys.">${order
      .map((id) => {
        const [title] = dashboards[id];
        const [topic, finding, tip] = findings[id];
        return `<article class="dash" data-id="${id}" aria-label="${title}"><div class="tilt"><div class="dash-frame"><img src="assets/view-${id}.webp" alt="${title} dashboard" width="1680" height="1170" loading="lazy"><button type="button" class="enter" aria-label="Use the ${title} dashboard here"></button><a class="enter" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer" aria-label="Open the ${title} dashboard in Tableau"></a><div class="veil" aria-hidden="true"><i></i><i></i><i></i><i></i></div><span class="cue" aria-hidden="true">${icon("pointer", 16)}<span class="on-large">Hover to explore</span><span class="on-phone">Tap to explore</span></span></div>
<div class="dash-copy"><small>Tableau · ${topic}</small><h3>${finding}</h3><p>${tip}</p><a class="round" href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${title} in Tableau" title="Open in Tableau">${icon("tableau", 24)}</a></div></div></article>`;
      })
      .join("")}</div>
<div class="stage-nav"><button type="button" data-step="-1" aria-label="Previous">←</button><div class="dots"></div><button type="button" data-step="1" aria-label="Next">→</button><button type="button" class="hold"></button></div>`,
  );
  const track = container.querySelector(".stage-track"),
    dotBox = container.querySelector(".dots"),
    [back, next, hold] = container.querySelectorAll(".stage-nav > button");
  let cards = [],
    dots = [],
    current = 0,
    frame = null,
    auto = !still.matches,
    hovering = false,
    visible = false,
    timer = null,
    intent = null,
    ahead = null;

  const left = (card) => card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2;
  const go = (i, smooth = true) =>
    track.scrollTo({
      left: left(cards[(i + cards.length) % cards.length]),
      behavior: smooth && !still.matches ? "smooth" : "instant",
    });

  // Tableau
  const isLive = (card) => card.classList.contains("live");
  const exploring = () => container.querySelector(".exploring");
  function close(card) {
    if (!isLive(card)) return;
    card.querySelector("iframe").remove();
    card.querySelector(".loading")?.remove();
    card.classList.remove("live", "exploring");
  }
  const closeAll = () => cards.forEach(close);
  const fit = (box) => box.style.setProperty("--fit", box.clientWidth / 1120);
  // The picture stays until Tableau is ready. At most three views stay loaded.
  function open(card) {
    const { id } = card?.dataset ?? {};
    if (!id || !large.matches || isLive(card)) return;
    const loaded = cards.filter(isLive);
    if (loaded.length > 2) {
      const far = (c) => Math.abs(cards.indexOf(c) - cards.indexOf(card));
      close(loaded.sort((x, y) => far(y) - far(x))[0]);
    }
    const view = document.createElement("iframe");
    const [book, sheet] = new URL(dashboardURL(id)).pathname.split("/").slice(-2);
    view.src = `https://public.tableau.com/views/${book}/${sheet}?:embed=y&:showVizHome=no&:toolbar=no&:tabs=no&:device=desktop`;
    view.title = dashboards[id][0] + ", live on Tableau Public";
    view.referrerPolicy = "no-referrer";
    const box = card.querySelector(".dash-frame");
    const wait = document.createElement("p");
    wait.className = "loading";
    wait.setAttribute("role", "status");
    wait.textContent = "Loading from Tableau…";
    const slow = setTimeout(() => {
      wait.innerHTML = `Tableau is slow right now. <a href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer">Open it in a new tab</a>`;
    }, 9000);
    view.onload = () => {
      clearTimeout(slow);
      // The page loads before its charts do, so wait a moment to swap.
      setTimeout(() => {
        wait.remove();
        view.classList.add("loaded");
        // Get the next one ready, so moving on feels immediate.
        if ((!auto || hovering) && cards[current] === card) ahead = setTimeout(() => open(cards[current + 1]), 1800);
      }, 2200);
    };
    box.append(view, wait);
    card.classList.add("live");
    fit(box);
    sync();
  }
  function explore(card) {
    stop();
    open(card);
    card.classList.add("exploring");
    card.querySelector("iframe")?.focus({ preventScroll: true });
  }
  function leave() {
    exploring()?.classList.remove("exploring");
  }
  let resting = null,
    spot = "";
  function cover() {
    clearTimeout(resting);
    container.querySelector(".veil.open")?.classList.remove("open");
  }
  function uncover(card, e) {
    const veil = card.querySelector(".veil"),
      { left: x, top: y } = veil.getBoundingClientRect();
    veil.style.setProperty("--x", `${(e.clientX - x).toFixed(0)}px`);
    veil.style.setProperty("--y", `${(e.clientY - y).toFixed(0)}px`);
    veil.classList.add("open");
    card.classList.add("tried");
    clearTimeout(resting);
    resting = setTimeout(cover, REST);
  }

  // Autoplay
  const onSlots = () => cards[current] === slots;
  function playTour(on) {
    const button = tour.querySelector(".play");
    if (button && tour.classList.contains("running") !== on && (on || tour.classList.contains("running"))) button.click();
  }
  function sync() {
    clearTimeout(timer);
    const playing = auto && visible && !hovering && !document.hidden;
    container.classList.toggle("playing", playing);
    if (hold.dataset.on !== String(auto)) {
      hold.dataset.on = auto;
      hold.innerHTML = icon(auto ? "pause" : "play");
      hold.setAttribute("aria-label", auto ? "Pause the showcase" : "Play the showcase");
    }
    // The slot demo moves on by itself when its short tour ends.
    if (playing && !onSlots()) timer = setTimeout(() => go(current + 1), HOLD);
  }
  function stop() {
    if (!auto) return;
    auto = false;
    sync();
  }
  tour.addEventListener("tourend", () => {
    if (!wide.matches) return;
    clearTimeout(timer);
    timer = setTimeout(() => auto && visible && !hovering && onSlots() && go(1), 2600);
  });
  hold.onclick = () => {
    auto = !auto;
    if (auto) closeAll();
    if (wide.matches && onSlots()) playTour(auto);
    sync();
  };

  function paint() {
    frame = null;
    const middle = track.scrollLeft + track.clientWidth / 2,
      before = current;
    let best = Infinity;
    cards.forEach((card, i) => {
      const gap = card.offsetLeft + card.offsetWidth / 2 - middle;
      card.style.setProperty("--far", still.matches ? 0 : Math.min(1, Math.abs(gap) / card.offsetWidth).toFixed(3));
      card.style.setProperty("--side", Math.sign(gap));
      if (Math.abs(gap) < best) {
        best = Math.abs(gap);
        current = i;
      }
    });
    cards.forEach((card, i) => {
      card.classList.toggle("center", i === current);
      card.inert = i !== current;
      if (i !== current) card.classList.remove("exploring");
    });
    dots.forEach((dot, i) => dot.setAttribute("aria-current", i === current));
    if (before === current) return;
    clearTimeout(intent);
    clearTimeout(ahead);
    cover();
    // Once a visitor is steering, each dashboard goes live as it arrives.
    if (!auto) intent = setTimeout(() => open(cards[current]), 350);
    // Coming back around to the slot demo starts its tour again.
    if (auto && onSlots()) playTour(true);
    sync();
  }
  const queue = () => (frame ??= requestAnimationFrame(paint));

  // Wide screens hold all six in one row. Smaller ones show the demo above.
  function arrange() {
    if (wide.matches) track.prepend(slots);
    else container.prepend(slots);
    slots.inert = false;
    slots.classList.toggle("lead", !wide.matches);
    cards = [...track.children];
    dotBox.innerHTML = cards.map((card) => `<button type="button" aria-label="${card.getAttribute("aria-label")}"><i></i></button>`).join("");
    dots = [...dotBox.children];
    dots.forEach((dot, i) => {
      dot.onclick = () => {
        stop();
        go(i);
      };
    });
    current = 0;
    cards.forEach((card) => {
      const box = card.querySelector(".dash-frame");
      if (box) fit(box);
    });
    go(0, false);
    paint();
    sync();
  }
  wide.addEventListener("change", arrange);
  still.addEventListener("change", () => {
    auto = !still.matches;
    queue();
    sync();
  });
  addEventListener(
    "resize",
    () => {
      cards.forEach((card) => card.dataset.id && fit(card.querySelector(".dash-frame")));
      go(current, false);
    },
    { passive: true },
  );
  track.addEventListener("scroll", queue, { passive: true });
  for (const button of [back, next])
    button.onclick = () => {
      stop();
      go(current + Number(button.dataset.step));
    };
  track.onkeydown = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move || e.target !== track) return;
    e.preventDefault();
    stop();
    go(current + move);
  };
  // Scripted clicks from the tour are not a visitor taking over.
  for (const type of ["pointerdown", "keydown", "input"])
    container.addEventListener(type, (e) => e.isTrusted && !e.target.closest(".hold") && e.key !== "Tab" && stop(), { passive: true });
  container.addEventListener("wheel", (e) => Math.abs(e.deltaX) > Math.abs(e.deltaY) + 2 && stop(), { passive: true });
  container.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && !e.target.closest(".hold") && stop());

  for (const card of track.children) {
    const box = card.querySelector(".dash-frame");
    if (!box) continue;
    // The button is for the keyboard. A mouse or finger meets the veil first.
    box.querySelector("button").onclick = () => explore(card);
    const veil = box.querySelector(".veil");
    veil.style.setProperty("--r", OPENING + "px");
    veil.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || cards[current] !== card) return;
      // Browsers can repeat a move when the page shifts under a still mouse.
      const here = `${e.clientX} ${e.clientY}`;
      if (here === spot) return;
      spot = here;
      if (card.querySelector("iframe.loaded")) return uncover(card, e);
      // Resting the mouse on a dashboard loads it. Scrolling past does not.
      if (isLive(card)) return;
      clearTimeout(intent);
      intent = setTimeout(() => hovering && open(card), 200);
    });
    veil.addEventListener("pointerdown", (e) => {
      stop();
      if (e.pointerType === "touch") return;
      card.querySelector("iframe.loaded") ? uncover(card, e) : open(card);
    });
    veil.addEventListener("click", (e) => e.pointerType === "touch" && explore(card));
    box.addEventListener("mouseleave", () => {
      cover();
      leave();
    });
  }
  // The neighbors on each side are targets too. They are inert, so the row
  // receives the click and works out which card is under it.
  const beside = (x) =>
    cards.findIndex((card, i) => {
      const { left: a, right: b } = card.getBoundingClientRect();
      return Math.abs(i - current) === 1 && x >= a && x <= b;
    });
  track.addEventListener("mousemove", (e) => track.classList.toggle("peek", e.target === track && beside(e.clientX) >= 0), { passive: true });
  track.addEventListener("click", (e) => {
    const i = e.target === track ? beside(e.clientX) : -1;
    if (i < 0) return;
    stop();
    go(i);
  });
  // Touch has no leaving, so the next touch outside the dashboard does it.
  document.addEventListener("pointerdown", (e) => !e.target.closest?.(".exploring .dash-frame") && leave(), { passive: true });
  container.addEventListener("mouseenter", () => {
    if (!mouse.matches) return;
    hovering = true;
    if (onSlots() && auto) playTour(false);
    // Get the first dashboards ready while the visitor looks around.
    clearTimeout(ahead);
    ahead = setTimeout(() => hovering && open(onSlots() ? cards[1] : cards[current]), 350);
    sync();
  });
  container.addEventListener("mouseleave", () => {
    hovering = false;
    clearTimeout(intent);
    clearTimeout(ahead);
    // Nobody clicked inside, so let the showcase carry on.
    if (auto && onSlots()) playTour(true);
    sync();
  });
  // A click inside Tableau moves focus into its frame. That counts as exploring.
  addEventListener("blur", () => setTimeout(() => container.contains(document.activeElement) && document.activeElement.tagName === "IFRAME" && stop()));
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      sync();
    },
    { rootMargin: "-25% 0px -25%" },
  ).observe(track);
  arrange();
}
