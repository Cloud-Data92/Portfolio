// The hero illustration is a local SVG. Signals run once on arrival, then the
// stack opens with native scrolling. Nothing runs while it is offscreen.
export function initNetwork(art) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const intro = 4600; // Ambient motion ends within five seconds.
  let layers = [],
    signals = [],
    frame = null,
    started = null,
    visible = false;

  function attach() {
    const svg = art.contentDocument?.documentElement;
    const cables = svg?.querySelector?.("#connections");
    if (!cables || signals.length) return;
    layers = [...svg.querySelectorAll("[data-depth]")];
    signals = [...cables.children].map((line, i) => {
      const pulse = line.cloneNode(false);
      for (const [key, value] of Object.entries({
        stroke: "#1558ee",
        "stroke-width": 3,
        "stroke-linecap": "round",
        pathLength: 1,
        "stroke-dasharray": ".17 1.3",
        opacity: 0,
      }))
        pulse.setAttribute(key, value);
      cables.append(pulse);
      return { pulse, delay: (i % 4) * 0.09 };
    });
    play();
  }
  function paint(progress, travel) {
    for (const layer of layers)
      layer.setAttribute(
        "transform",
        `translate(0 ${(progress * layer.dataset.depth).toFixed(2)})`,
      );
    for (const { pulse, delay } of signals) {
      const t = Math.max(0, Math.min(1, (travel - delay) / 0.7));
      pulse.setAttribute("stroke-dashoffset", 0.17 - 1.17 * t);
      pulse.setAttribute("opacity", Math.min(1, t * 8, (1 - t) * 8));
    }
  }
  const depth = () =>
    Math.min(1, scrollY / Math.max(300, art.offsetHeight * 1.18));
  function tick(now) {
    frame = null;
    if (motion.matches) return paint(0, 0);
    started ??= now;
    const elapsed = now - started;
    const running = elapsed < intro && visible && !document.hidden;
    // Two passes of the signals. The layers lift slightly and settle.
    const travel = running ? ((elapsed / intro) * 2) % 1 : depth();
    const lift = running ? 0.22 * Math.sin((elapsed / intro) * Math.PI) : 0;
    paint(Math.max(depth(), lift), travel);
    if (running) frame = requestAnimationFrame(tick);
  }
  const queue = () => {
    if (visible && frame === null) frame = requestAnimationFrame(tick);
  };
  function play() {
    started = null;
    queue();
  }
  art.addEventListener("load", attach);
  new IntersectionObserver(([entry]) => {
    const entered = entry.isIntersecting && !visible;
    visible = entry.isIntersecting;
    if (entered) play();
  }).observe(art);
  addEventListener("scroll", queue, { passive: true });
  motion.addEventListener("change", queue);
  attach();
}
