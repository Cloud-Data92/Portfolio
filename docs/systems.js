import {
  clock,
  newsEvents,
  newsState,
  flightTracks,
  flightAt,
  flightHeight,
  flightPhase,
} from "./replays.js";

// Run only while the demo is on screen, the tab is active and the visitor
// has not paused it. Reduced motion starts paused and still allows Play.
function playback(root, button, { start, stop, finished = () => false, restart }) {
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
  const routes = $("routes"),
    planes = $("planes");
  const spark = $("spark");
  let selected = 0,
    time = 0,
    last = null,
    frame = null,
    shown = "";

  const marks = flightTracks.map((track, i) => {
    const d = `M${track.path[0]}C${track.path.slice(1).join(" ")}`;
    const route = svg("path", { d, class: "route" }, routes);
    const halo = svg("path", { d, class: "trail-halo" }, routes);
    const trail = svg("path", { d, class: "trail", stroke: track.color }, routes);
    const length = trail.getTotalLength();
    const group = svg("g", { class: "plane" }, planes);
    svg("circle", { r: 24, class: "ping", fill: track.color }, group);
    svg("circle", { r: 15, class: "disc", stroke: track.color }, group);
    const symbol = svg(
      "path",
      {
        d: "M0-11 1.9-3 10.5 2.6V4.6L1.9 2.4V7.3L4.6 10V11.3L0 10-4.6 11.3V10L-1.9 7.3V2.4L-10.5 4.6V2.6L-1.9-3Z",
        fill: track.color,
      },
      group,
    );
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--flight", track.color);
    button.innerHTML = `<i aria-hidden="true"></i>${track.id}`;
    $("list").append(button);
    button.onclick = group.onclick = () => select(i);
    // Arc length and Bezier time differ. Sample once to join trail and aircraft.
    const reach = Array.from({ length: 161 }, () => 0);
    let previous = flightAt({ ...track, offset: 0 }, 0);
    for (let n = 1; n <= 160; n++) {
      const point = flightAt({ ...track, offset: 0 }, Math.min(n / 160, 0.99999));
      reach[n] = reach[n - 1] + Math.hypot(point.x - previous.x, point.y - previous.y);
      previous = point;
    }
    return { route, halo, trail, length, reach, group, symbol, button };
  });

  function draw() {
    flightTracks.forEach((track, i) => {
      const mark = marks[i];
      const { t, x, y, heading } = flightAt(track, time);
      mark.group.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      mark.symbol.setAttribute("transform", `rotate(${heading.toFixed(1)})`);
      const n = Math.floor(t * 160);
      const flown =
        mark.reach[n] + (mark.reach[Math.min(160, n + 1)] - mark.reach[n]) * (t * 160 - n);
      const tail = Math.min(flown, 230);
      for (const line of [mark.halo, mark.trail]) {
        line.setAttribute("stroke-dasharray", `${tail} ${mark.length * 2}`);
        line.setAttribute("stroke-dashoffset", tail - flown);
      }
    });
    const track = flightTracks[selected];
    const { t, heading } = flightAt(track, time);
    const height = flightHeight(track, t);
    const text = [
      (Math.round(height / 50) * 50).toLocaleString("en-US"),
      flightPhase(track, t),
      String(Math.round((heading + 360) % 360)).padStart(3, "0") + "°",
    ];
    if (text.join() !== shown) {
      shown = text.join();
      $("height").textContent = text[0];
      $("phase").textContent = text[1];
      $("heading").textContent = text[2];
    }
    const cursor = $("cursor");
    cursor.setAttribute("cx", 4 + t * 192);
    cursor.setAttribute("cy", level(height));
  }
  const level = (feet) => 52 - ((feet - 3000) / 10000) * 46;
  function select(i) {
    selected = i;
    const track = flightTracks[i];
    marks.forEach((mark, j) => {
      const active = j === i;
      mark.button.setAttribute("aria-pressed", active);
      for (const el of [mark.route, mark.halo, mark.trail, mark.group])
        el.classList.toggle("active", active);
    });
    planes.append(marks[i].group);
    root.style.setProperty("--flight", track.color);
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
  select(0);
  playback(root, $("play"), {
    start() {
      last = null;
      frame = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(frame);
    },
  });
}

// Each story takes three beats: received, checked, then sent or held.
const BEATS = 3;
export function alertView(step) {
  const last = newsEvents.length * BEATS - 1;
  const s = Math.max(0, Math.min(last, step));
  const count = Math.floor(s / BEATS) + 1,
    beat = s % BEATS;
  const rows = newsState(count);
  const current = rows.at(-1);
  const settled = beat === 0 ? rows.slice(0, -1) : rows;
  const sent = (beat === BEATS - 1 ? rows : rows.slice(0, -1)).filter(
    (row) => row.status === "Preview",
  );
  return { count, beat, rows, current, settled, sent, last };
}
export function alertReason(row, rows) {
  if (row.status === "Preview") return "New story. Alert sent.";
  if (row.status === "Stale") return "Too old. Held back.";
  if (row.status === "Throttled") return "Too soon after the last alert. Held back.";
  const first = rows.find((r) => r.key === row.key);
  return `Same story as ${clock(first.at)}. Held back.`;
}
export function initAlerts(root) {
  const $ = (name) => root.querySelector(`[data-n="${name}"]`);
  const seek = $("seek"),
    feed = $("feed"),
    stages = [...root.querySelectorAll(".stage")];
  const last = newsEvents.length * BEATS - 1;
  let step = 4 * BEATS + 2,
    timer = null,
    posted = null;
  seek.max = newsEvents.length;
  $("ticks").innerHTML = newsEvents.map(() => "<i></i>").join("");
  const ticks = [...$("ticks").children];

  function draw(animate = false) {
    const { count, beat, current, settled, sent, rows } = alertView(step);
    const held = current.status !== "Preview";
    $("headline").textContent = current.title;
    $("from").textContent = `${current.source} · ${clock(current.at)}`;
    $("result").textContent = beat === 0 ? "Checking…" : alertReason(current, rows);
    root.dataset.outcome = beat === 0 ? "checking" : held ? "held" : "sent";
    stages.forEach((el, i) => {
      el.classList.toggle("on", i <= (held ? Math.min(beat, 1) : beat));
      el.classList.toggle("blocked", held && beat > 0 && i === 1);
    });
    ticks.forEach((el, i) => {
      const row = settled[i];
      el.className = !row ? "" : row.status === "Preview" ? "sent" : "held";
    });
    seek.value = count;
    seek.setAttribute(
      "aria-valuetext",
      `Story ${count} of ${newsEvents.length}: ${current.title}`,
    );
    const key = sent.map((row) => row.tick).join();
    if (key !== posted) {
      posted = key;
      feed.innerHTML = sent
        .slice(-3)
        .map(
          (row) => `<li data-kind="${row.kind}">
<span class="avatar" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5 18a1 1 0 1 0 2 0 1 1 0 0 0-2 0M5 11.5A7.5 7.5 0 0 1 12.5 19M5 5a14 14 0 0 1 14 14"/></svg></span>
<div><p class="author">News alerts <b>APP</b> <time>${clock(row.at)}</time></p>
<div class="embed"><small>${row.kind}</small><strong>${row.title}</strong><span>${row.source}</span></div></div></li>`,
        )
        .join("");
      if (animate) feed.lastElementChild?.classList.add("arrive");
    }
  }
  const control = playback(root, $("play"), {
    start() {
      timer = setInterval(() => {
        step = Math.min(last, step + 1);
        draw(true);
        if (step === last) control.sync();
      }, 720);
    },
    stop() {
      clearInterval(timer);
    },
    finished: () => step === last,
    restart() {
      step = 0;
      draw();
    },
  });
  seek.oninput = () => {
    step = (seek.value - 1) * BEATS + (BEATS - 1);
    control.pause();
    draw();
  };
  draw();
}
