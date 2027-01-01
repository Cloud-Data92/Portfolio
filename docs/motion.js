// Only animate newly encountered content. Initial paint, deep links and
// keyboard navigation must never depend on an animation completing.
export function initMotion() {
  if (!("IntersectionObserver" in window)) return;
  const steps = document.querySelector(".career-steps");
  steps.classList.add("wait");
  new IntersectionObserver(([entry], observer) => {
    if (entry.isIntersecting) {
      steps.classList.remove("wait");
      observer.disconnect();
    }
  }, {threshold: 0.25}).observe(steps);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scrollLinked = CSS.supports("animation-timeline: view()");
  const candidates = document.querySelectorAll(
    "#projects .sectionhead, .system-card .sys-intro, .aviation-console, .market-screen, .news-screen, .story-subheading, .project-card, .project-support, #batch-question, #lineage-teaser, .insight-figure, #lab .sectionhead, #cases > *, #supporting-cases > *, #archive .intro, #originals, .tableau-overview-title, .tableau-overview-card, #contact .wrap, footer .wrap",
  );
  // Reveal plot geometry once. The data labels stay in place.
  const charts = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.intersectionRatio < 0.24) continue;
        charts.unobserve(entry.target);
        if (!reduced.matches) entry.target.classList.add("drawn");
      }
    },
    { threshold: 0.24 },
  );
  document
    .querySelectorAll(".case .visual")
    .forEach((chart) => charts.observe(chart));
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (!isIntersecting) continue;
        reveal.unobserve(target);
        if (
          reduced.matches ||
          boundingClientRect.top < innerHeight * 0.28 ||
          target.matches(":focus-within") ||
          target.closest(":target")
        )
          continue;
        target.classList.add("entering");
        target.addEventListener(
          "animationend",
          () => target.classList.remove("entering"),
          { once: true },
        );
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  const sync = () => {
    reveal.disconnect();
    let lastTop = -1,
      column = 0;
    for (const target of candidates) {
      target.classList.remove("entering");
      if (reduced.matches || scrollLinked) continue;
      const { top } = target.getBoundingClientRect();
      if (top < innerHeight) continue;
      // Stagger only siblings sharing a row. Stacked phone layouts have no delay.
      column = Math.abs(top - lastTop) < 2 ? column + 1 : 0;
      lastTop = top;
      target.style.setProperty("--delay", Math.min(3, column) * 36 + "ms");
      reveal.observe(target);
    }
  };
  reduced.addEventListener("change", sync);
  sync();
  // A passive reading indicator never hijacks scrolling or changes URL/history.
  const header = document.querySelector("header");
  const progress = document.createElement("div");
  progress.className = "reading-line";
  progress.setAttribute("aria-hidden", "true");
  header.append(progress);
  const links = [
    ...header.querySelectorAll('nav a[href^="#"], a.btn[href^="#"]'),
  ];
  const chapters = links
    .map((link) => ({
      link,
      section: document.querySelector(link.getAttribute("href")),
    }))
    .filter((c) => c.section);
  let pending = false,
    active = null;
  const art = networkDepth(document.getElementById("network"), reduced, queue);
  const studio = document.querySelector(".workspace-chapter");
  let night = false;
  function update() {
    pending = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const edge = header.offsetHeight / 2;
    const dark =
      studio.getBoundingClientRect().top <= edge &&
      studio.getBoundingClientRect().bottom > edge;
    const position = chapters
      .filter(
        (c) =>
          c.section.getBoundingClientRect().top <=
          Math.min(220, innerHeight * 0.38),
      )
      .at(-1);
    art();
    if (night !== dark) {
      night = dark;
      header.toggleAttribute("data-night", dark);
    }
    progress.style.transform =
      "scaleX(" + Math.min(1, Math.max(0, max > 0 ? scrollY / max : 0)) + ")";
    const current = position;
    if (current === active) return;
    active = current;
    for (const { link } of chapters) {
      if (link === current?.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  function queue() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue, { passive: true });
  reduced.addEventListener("change", queue);
  if ("ResizeObserver" in window)
    new ResizeObserver(queue).observe(document.querySelector("main"));
  update();
}

// Treat the local SVG as a complete illustration even if its document is unavailable.
function networkDepth(art, reduced, queue) {
  let layers = [],
    signals = [],
    last = -1;
  function attach() {
    const svg = art.contentDocument?.documentElement;
    if (!svg || svg.localName !== "svg") return;
    layers = [...svg.querySelectorAll("[data-depth]")];
    const cables = svg.querySelector("#connections");
    if (!cables || signals.length) return;
    signals = [...cables.children].map((line, i) => {
      const pulse = line.cloneNode(false);
      pulse.setAttribute("stroke", "#1558ee");
      pulse.setAttribute("stroke-width", "3");
      pulse.setAttribute("stroke-linecap", "round");
      pulse.setAttribute("pathLength", "1");
      pulse.setAttribute("stroke-dasharray", ".17 1.3");
      pulse.setAttribute("opacity", "0");
      cables.append(pulse);
      return { pulse, delay: (i % 3) * 0.08 };
    });
    last = -1;
    queue();
  }
  art.addEventListener("load", attach);
  attach();
  return () => {
    // Only the first viewport drives the exploded stack. No timer is running at rest.
    const progress = reduced.matches
      ? 0
      : Math.min(1, scrollY / Math.max(300, art.offsetHeight * 1.18));
    if (last === progress) return;
    last = progress;
    for (const layer of layers) {
      layer.setAttribute(
        "transform",
        "translate(0 " + progress * Number(layer.dataset.depth) + ")",
      );
    }
    for (const { pulse, delay } of signals) {
      const t = Math.max(0, Math.min(1, (progress - delay) / 0.76));
      pulse.setAttribute("stroke-dashoffset", String(0.17 - 1.17 * t));
      pulse.setAttribute("opacity", String(Math.min(1, t * 8, (1 - t) * 8)));
    }
  };
}
