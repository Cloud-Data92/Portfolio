// Only animate newly encountered content. Initial paint, deep links and
// keyboard navigation must never depend on an animation completing.
export function initMotion() {
  if (!("IntersectionObserver" in window)) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const candidates = document.querySelectorAll(
    "#projects .sectionhead, .project-card, .project-support, #lab .sectionhead, #cases > *, #services .cap-grid > *, #archive .intro, footer .wrap",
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
  const reveal = new IntersectionObserver((entries) => {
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
  });
  const sync = () => {
    reveal.disconnect();
    let lastTop = -1,
      column = 0;
    for (const target of candidates) {
      target.classList.remove("entering");
      if (reduced.matches) continue;
      const { top } = target.getBoundingClientRect();
      if (top < innerHeight) continue;
      // Stagger only siblings sharing a row. Stacked phone layouts have no delay.
      column = Math.abs(top - lastTop) < 2 ? column + 1 : 0;
      lastTop = top;
      target.style.setProperty("--delay", Math.min(3, column) * 54 + "ms");
      reveal.observe(target);
    }
  };
  reduced.addEventListener("change", sync);
  sync();
}
