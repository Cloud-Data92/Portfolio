// Only animate newly encountered content. Initial paint, deep links and
// keyboard navigation must never depend on an animation completing.
export function initMotion() {
  if (!("IntersectionObserver" in window)) return;
  (() => {
    const s = document.querySelector(".career-steps");
    s.classList.add("wait");
    new IntersectionObserver(
      (e, o) => {
        if (e[0].isIntersecting) {
          s.classList.remove("wait");
          o.disconnect();
        }
      },
      { threshold: 0.4 },
    ).observe(s);
  })();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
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
