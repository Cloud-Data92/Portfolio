import {
  SIDES,
  regions,
  flightAt,
  traffic,
  flightHeight,
  flightPhase,
} from "./replays.js";

// Run only while the demo is on screen, the tab is active and the visitor
// has not paused it. Reduced motion starts paused and still allows Play.
export function playback(root, button, { start, stop, finished = () => false, restart }) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let wanted = !motion.matches,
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
    wanted = !motion.matches;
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

const LOOP = 46000;
const PLANE =
  "M0-11 1.9-3 10.5 2.6V4.6L1.9 2.4V7.3L4.6 10V11.3L0 10-4.6 11.3V10L-1.9 7.3V2.4L-10.5 4.6V2.6L-1.9-3Z";
const NS = "http://www.w3.org/2000/svg";
function svg(name, attributes, parent) {
  const el = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes))
    el.setAttribute(key, value);
  parent?.append(el);
  return el;
}

export function initFlights(root) {
  const $ = (name) => root.querySelector(`[data-f="${name}"]`);
  let others = [],
    small = [];
  const routes = $("routes"),
    planes = $("planes"),
    spark = $("spark");
  let region = regions[0],
    marks = [],
    selected = 0,
    time = 0,
    last = null,
    frame = null,
    shown = "";
  const level = (feet) => 54 - ((feet - 14000) / 25000) * 46;

  function load(next) {
    region = next;
    selected = 0;
    $("base").setAttribute("href", `assets/map-${region.id}.svg`);
    root
      .querySelector(".flight-map")
      .setAttribute("aria-label", `Fictional aircraft near the ${region.name}`);
    $("places").innerHTML = region.places
      .map(([name, x, y, kind]) =>
        kind !== "city"
          ? `<text class="${kind}" x="${x}" y="${y}" text-anchor="middle">${name.toUpperCase()}</text>`
          : `<circle cx="${x}" cy="${y}" r="2.6"/><text x="${x + 8}" y="${y + 4}">${name}</text>`,
      )
      .join("");
    routes.replaceChildren();
    planes.replaceChildren();
    others = traffic(region);
    $("others").innerHTML = others
      .map(({ side }) => `<path fill="${SIDES[side].color}" d="${PLANE}"/>`)
      .join("");
    small = [...$("others").children];
    const shown = [...others, ...region.tracks];
    $("legend").innerHTML = Object.entries(SIDES)
      .map(([side, { label, color }]) => `<li style="--side:${color}">${label} <b>${shown.filter((t) => t.side === side).length}</b></li>`)
      .join("");
    marks = region.tracks.map((track, i) => {
      const { color, label } = SIDES[track.side];
      const d = `M${track.path[0]}C${track.path.slice(1).join(" ")}`;
      const route = svg("path", { d, class: "route" }, routes);
      const trail = svg("path", { d, class: "trail", stroke: color }, routes);
      const group = svg(
        "g",
        { class: "plane", role: "button", tabindex: 0, "aria-label": `${track.id}, ${label}` },
        planes,
      );
      svg("circle", { r: 24, class: "ping", fill: color }, group);
      svg("circle", { r: 14, class: "disc", stroke: color }, group);
      const symbol = svg(
        "path",
        {
          d: PLANE,
          fill: color,
        },
        group,
      );
      group.onclick = () => select(i);
      group.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        select(i);
      };
      // Arc length and Bezier time differ. Sample once to join trail and aircraft.
      const reach = [0];
      const still = { ...track, offset: 0 };
      let previous = flightAt(still, 0);
      for (let n = 1; n <= 160; n++) {
        const point = flightAt(still, Math.min(n / 160, 0.99999));
        reach[n] = reach[n - 1] + Math.hypot(point.x - previous.x, point.y - previous.y);
        previous = point;
      }
      return { route, trail, length: trail.getTotalLength(), reach, group, symbol };
    });
    for (const button of $("regions").children)
      button.setAttribute("aria-pressed", button.dataset.region === region.id);
    select(0);
  }
  function draw() {
    others.forEach((track, i) => {
      const { x, y, heading } = flightAt(track, time);
      small[i].setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${heading.toFixed(1)}) scale(.62)`);
    });
    region.tracks.forEach((track, i) => {
      const mark = marks[i];
      const { t, x, y, heading } = flightAt(track, time);
      mark.group.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      mark.symbol.setAttribute("transform", `rotate(${heading.toFixed(1)})`);
      const n = Math.floor(t * 160);
      const flown =
        mark.reach[n] + (mark.reach[Math.min(160, n + 1)] - mark.reach[n]) * (t * 160 - n);
      const tail = Math.min(flown, 170);
      mark.trail.setAttribute("stroke-dasharray", `${tail} ${mark.length * 2}`);
      mark.trail.setAttribute("stroke-dashoffset", tail - flown);
    });
    const track = region.tracks[selected];
    const { t, heading } = flightAt(track, time);
    const height = flightHeight(track, t);
    const text = [
      (Math.round(height / 100) * 100).toLocaleString("en-US"),
      flightPhase(track, t),
      String(Math.round((heading + 360) % 360)).padStart(3, "0") + "°",
    ];
    if (text.join() !== shown) {
      shown = text.join();
      $("height").textContent = text[0];
      $("phase").textContent = `${SIDES[track.side].label} · ${text[1]}`;
      $("heading").textContent = text[2];
    }
    $("cursor").setAttribute("cx", 4 + t * 192);
    $("cursor").setAttribute("cy", level(height));
  }
  function select(i) {
    selected = i;
    const track = region.tracks[i];
    marks.forEach((mark, j) => {
      mark.group.setAttribute("aria-pressed", j === i);
      for (const el of [mark.route, mark.trail, mark.group])
        el.classList.toggle("active", j === i);
    });
    root.style.setProperty("--flight", SIDES[track.side].color);
    $("name").textContent = track.id;
    const line = Array.from(
      { length: 49 },
      (_, n) => `${(4 + n * 4).toFixed(1)} ${level(flightHeight(track, n / 48)).toFixed(1)}`,
    );
    spark.querySelector(".line").setAttribute("d", "M" + line.join("L"));
    spark.querySelector(".area").setAttribute("d", `M4 58L${line.join("L")}L196 58Z`);
    shown = "";
    draw();
  }
  function tick(now) {
    if (last !== null) time = (time + Math.min(now - last, 60) / LOOP) % 1;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  $("regions").innerHTML = regions
    .map((r) => `<button type="button" data-region="${r.id}">${r.name}</button>`)
    .join("");
  $("regions").onclick = (e) => {
    const button = e.target.closest("button");
    if (button) load(regions.find((r) => r.id === button.dataset.region));
  };
  load(regions[0]);
  playback(root, $("play"), {
    start() {
      last = null;
      frame = requestAnimationFrame(tick);
    },
    stop: () => cancelAnimationFrame(frame),
  });
}
