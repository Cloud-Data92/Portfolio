import { pad } from "../docs/replays.js";

// Start only on request. Scrolling away pauses without resuming on return.
export function player(root, prefix, total, initial, render, interpolate) {
  const find = (id) => root.querySelector("#" + prefix + "-" + id);
  const play = find("play"),
    seek = find("seek"),
    counter = find("counter");
  const speed = find("speed");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer = null,
    frame = null,
    visible = true;
  let index = initial,
    position = initial;
  seek.max = total;
  const running = () => frame !== null || timer !== null;
  function stop() {
    cancelAnimationFrame(frame);
    clearInterval(timer);
    frame = timer = null;
    play.textContent = index === total ? "↻ Replay" : "▶ Play";
    play.setAttribute("aria-pressed", "false");
    root.removeAttribute("data-playing");
  }
  function pause() {
    stop();
  }
  function draw(n) {
    index = n;
    seek.value = n;
    counter.textContent = pad(n) + " / " + total;
    seek.setAttribute("aria-valuetext", n + " of " + total);
    render(n);
    if (!running()) stop();
  }
  function inspect(n) {
    pause();
    position = n;
    draw(n);
  }
  function start() {
    if (running()) return;
    if (index === total) {
      position = 1;
      draw(1);
    }
    const end = total;
    const interval = 2000 / Number(speed?.value ?? 1);
    if (interpolate && !motion.matches) {
      // Keep fractional position on pause. Only observations update the history.
      const from = position,
        startTime = performance.now();
      function tick(now) {
        position = Math.min(
          end,
          from + Math.max(0, now - startTime) / interval,
        );
        if (Math.floor(position) !== index) draw(Math.floor(position));
        interpolate(position);
        if (position === end) pause();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    } else {
      timer = setInterval(() => {
        position = index + 1;
        draw(position);
        if (index >= end) pause();
      }, interval);
    }
    root.setAttribute("data-playing", "");
    play.setAttribute("aria-pressed", "true");
    play.textContent = "Ⅱ Pause";
  }
  if (speed)
    speed.onchange = () => {
      if (running()) {
        stop();
        start();
      }
    };
  play.onclick = () => {
    running() ? stop() : start();
  };
  seek.oninput = () => inspect(+seek.value);
  find("step").onclick = () => inspect((index % total) + 1);
  find("reset").onclick = () => inspect(1);
  function sync() {
    if (!visible || document.hidden) stop();
  }
  if ("IntersectionObserver" in window)
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.22;
        sync();
      },
      { threshold: 0.22 },
    ).observe(root);
  motion.addEventListener("change", () => {
    stop();
    if (motion.matches && interpolate) {
      position = index;
      interpolate(position);
    }
  });
  document.addEventListener("visibilitychange", sync);
  root.addEventListener("focusin", (e) => {
    if (!e.target.closest(".deck")) pause();
  });
  draw(initial);
  return {
    pause,
    inspect,
    redraw: () => {
      draw(index);
      if (interpolate) interpolate(position);
    },
  };
}
