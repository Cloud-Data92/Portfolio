// Run only while the demo is on screen, the tab is active and the visitor
// has not paused it. Reduced motion, or auto: false, starts paused and still allows Play.
export function playback(root, button, { start, stop, finished = () => false, restart, auto = true }) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let wanted = auto && !motion.matches,
    visible = false,
    running = false;
  function sync() {
    const next = wanted && visible && !document.hidden && !finished();
    if (next !== running) {
      running = next;
      running ? start() : stop();
    }
    button.textContent = finished() ? "Replay" : wanted ? "Pause" : "Play";
    root.toggleAttribute("data-running", running);
  }
  button.onclick = () => {
    if (finished()) {
      restart();
      wanted = true;
    } else wanted = !wanted;
    sync();
  };
  motion.addEventListener("change", () => {
    wanted = auto && !motion.matches;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      sync();
    },
    { rootMargin: "-70px 0px -18%" },
  ).observe(root);
  sync();
  return {
    sync,
    pause() {
      wanted = false;
      sync();
    },
  };
}
