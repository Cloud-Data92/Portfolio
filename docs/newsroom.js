import { SIDES, regions, traffic } from "./replays.js";
import { WORLD, initMapLife, project } from "./map-life.js";
export { WORLD };

// Sample stories run through the same kinds of checks the original scripts used:
// age, title similarity, a keyword and source score, then a wait between alerts.
export const LIMITS = {
  age: 120, // minutes
  match: 0.62, // share of title words in common
  wait: { Breaking: 3, Priority: 7, Routine: 15 }, // minutes since the last alert
};
const START = 8 * 60;
export const SHAPE = 391 / 900; // height of a view for its width
const points = {
  strait: 2,
  outage: 2,
  warning: 2,
  closure: 2,
  delays: 1,
  record: 1,
  opens: 1,
  reopens: 1,
  high: 1,
  oil: 1,
};
const TRUSTED = 2;
// found, published, feed, source, trusted, title, topic, region, could affect, lon, lat, icon
export const stories = [
  [0, -8, "RSS", "Gulf Wire", 1, "Tanker delays grow near key strait", "Geopolitics", "Gulf and Hormuz", "Oil, shipping", 56.4, 26.5, "ship"],
  [4, -3, "GDELT", "Coast Daily", 0, "Tanker delays near key strait grow again", "Geopolitics", "Gulf and Hormuz", "Oil, shipping", 52.6, 27, "ship"],
  [6, 1, "RSS", "Harbor Radio", 1, "Shippers reroute after strait warning", "Shipping", "Red Sea", "Shipping, insurance", 43.3, 12.7, "ship"],
  [9, 5, "Search", "Valley Post", 0, "Shippers reroute after new strait warning", "Shipping", "Red Sea", "Shipping, insurance", 41.7, 14.7, "ship"],
  [12, 2, "GDELT", "Field Notes", 0, "Museum extends weekend hours", "Culture", "Eastern Mediterranean", "", 33.2, 35],
  [15, 11, "RSS", "Energy Desk", 1, "Oil terminal pauses loading", "Energy", "Black Sea", "Oil", 37.8, 44.6],
  [17, 12, "RSS", "Rail Bulletin", 1, "Rail link opens for rerouted freight", "Shipping", "Eastern Mediterranean", "Freight", 36, 36.5],
  [24, -130, "GDELT", "Dock Report", 0, "Port crowding eases after holiday", "Shipping", "Black Sea", "", 28.9, 44.1, "ship"],
  [28, 25, "RSS", "Flight Ledger", 1, "Airport outage delays Gulf flights", "Geopolitics", "Gulf and Hormuz", "Airlines", 55.4, 25.1, "plane"],
  [31, 27, "Search", "Island Times", 0, "Airport outage delays more Gulf flights", "Geopolitics", "Gulf and Hormuz", "Airlines", 51.5, 25.3, "plane"],
  [36, 30, "RSS", "Market Ledger", 1, "Freight rates reach six month high", "Markets", "Red Sea", "Shipping, retail", 39.4, 17.4],
  [39, 21, "GDELT", "City Beat", 0, "Night market returns to waterfront", "Culture", "Eastern Mediterranean", "", 35.4, 33.9],
  [47, 41, "RSS", "Energy Desk", 1, "Oil loading resumes at second port", "Energy", "Black Sea", "Oil, airlines", 41.5, 41.8],
  [55, 51, "RSS", "Port Signal", 1, "Canal reopens after two day closure", "Shipping", "Eastern Mediterranean", "Shipping, retail", 32.3, 31.2, "ship"],
  [60, 57, "RSS", "Harbor Radio", 1, "Convoy delays ease near strait", "Shipping", "Red Sea", "Shipping, insurance", 44.7, 12.1, "ship"],
  [63, 59, "GDELT", "Coast Daily", 0, "Gulf airport outage clears", "Geopolitics", "Gulf and Hormuz", "Airlines", 50, 26.8, "plane"],
  [66, 61, "Search", "Valley Post", 0, "Insurers cut rates on Black Sea grain", "Markets", "Black Sea", "Grain", 31.3, 45.9],
  [71, 66, "RSS", "Energy Desk", 1, "Oil tankers resume Gulf loading", "Energy", "Gulf and Hormuz", "Oil, shipping", 53.6, 24.9, "ship"],
  [74, 69, "Search", "Dock Report", 0, "Oil tankers resume loading in Gulf", "Energy", "Gulf and Hormuz", "Oil, shipping", 52.3, 25.9, "ship"],
  [80, 76, "RSS", "Port Signal", 1, "Ferry link reopens across eastern bay", "Shipping", "Eastern Mediterranean", "", 34.8, 32.5, "ship"],
].map(([at, published, feed, source, trusted, title, topic, region, affects, lon, lat, icon], i) => {
  const [x, y] = project(lon, lat);
  return {
    id: i + 1, at, published, feed, source, trusted: !!trusted, title, topic, region, affects, icon,
    x: Math.round(x),
    y: Math.round(y),
  };
});
// Headlines already on the board when the replay starts.
export const earlier = [
  ["Gulf and Hormuz", "Market Ledger", "Crude gains as strait traffic thins", "Energy", 34],
  ["Gulf and Hormuz", "Gulf Wire", "Insurers review cover for Gulf tankers", "Markets", 52],
  ["Red Sea", "Harbor Radio", "Carriers weigh longer route around Africa", "Shipping", 26],
  ["Red Sea", "Dock Report", "Ports add berths for rerouted cargo", "Shipping", 47],
  ["Eastern Mediterranean", "Coast Daily", "Airlines extend flight suspensions", "Geopolitics", 19],
  ["Eastern Mediterranean", "City Beat", "Envoys return for another round of talks", "Geopolitics", 41],
  ["Black Sea", "Port Signal", "Grain ships wait for clearance", "Markets", 23],
  ["Black Sea", "Energy Desk", "Port work pauses after overnight alert", "Geopolitics", 58],
  ["Gulf and Hormuz", "Dock Report", "Agents report longer port queues", "Shipping", 71],
  ["Gulf and Hormuz", "Energy Desk", "Jet fuel prices edge higher", "Energy", 88],
  ["Red Sea", "Market Ledger", "Tanker insurers raise premiums", "Markets", 66],
  ["Red Sea", "Coast Daily", "Fishing fleets told to stay near shore", "Shipping", 93],
  ["Eastern Mediterranean", "Port Signal", "Island ports handle extra ferries", "Shipping", 63],
  ["Eastern Mediterranean", "Energy Desk", "Power link repair enters second day", "Energy", 85],
  ["Black Sea", "Market Ledger", "Wheat futures climb on port delays", "Markets", 72],
  ["Black Sea", "Coast Daily", "Coastal route reopens after sweep", "Shipping", 96],
].map(([region, source, title, topic, ago]) => ({ region, source, title, topic, at: -ago, published: -ago }));
export const areas = ["Gulf and Hormuz", "Red Sea", "Eastern Mediterranean", "Black Sea"];
// Each view frames one area's stories together and stays on the map.
export function view(story) {
  const near = stories.filter((s) => s.region === story.region);
  const ends = (k) => [Math.min(...near.map((s) => s[k])), Math.max(...near.map((s) => s[k]))];
  const [x0, x1] = ends("x"),
    [y0, y1] = ends("y");
  const w = Math.max(250, (x1 - x0) * 1.75, ((y1 - y0) * 1.75) / SHAPE),
    h = w * SHAPE;
  const keep = (v, max) => Math.max(0, Math.min(max, v));
  return { x: keep((x0 + x1 - w) / 2, WORLD.w - w), y: keep((y0 + y1 - h) / 2, WORLD.h - h), w };
}
export const clock = (minute) => {
  const t = START + minute;
  return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
};
const words = (title) =>
  new Set(
    title
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      .filter((w) => !["the", "a", "an", "of", "to", "in"].includes(w)),
  );
export function similarity(a, b) {
  const x = words(a),
    y = words(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (x.size + y.size - shared);
}
// Recomputed from the first story each time, so seeking never changes a result.
export function review(count) {
  const seen = [];
  let last = null;
  return stories.slice(0, count).map((story) => {
    const age = story.at - story.published;
    const closest = seen.reduce(
      (best, other) => {
        const match = similarity(story.title, other.title);
        return match > best.match ? { match, other } : best;
      },
      { match: 0, other: null },
    );
    const keywords = [...words(story.title)]
      .filter((w) => points[w])
      .map((w) => [w, points[w]]);
    const score =
      keywords.reduce((s, [, p]) => s + p, 0) + (story.trusted ? TRUSTED : 0);
    const level = score >= 5 ? "Breaking" : score >= 3 ? "Priority" : "Routine";
    const wait = last === null ? null : story.at - last;
    const result =
      age > LIMITS.age
        ? "Too old"
        : closest.match >= LIMITS.match
          ? "Repeat"
          : score < TRUSTED
            ? "Logged only"
            : wait !== null && wait < LIMITS.wait[level]
              ? "Too soon"
              : "Sent";
    seen.push(story);
    if (result === "Sent") last = story.at;
    return { ...story, age, closest, keywords, score, level, wait, result };
  });
}
const why = (r) =>
  ({
    Sent: `${r.level} alert sent to Discord.`,
    Repeat: `Same story as ${r.closest.other?.source} at ${clock(r.closest.other?.at ?? 0)}. Not sent.`,
    "Too old": "Published more than two hours ago. Not sent.",
    "Too soon": `${r.level} alerts wait ${LIMITS.wait[r.level]} minutes after the last one. Not sent.`,
    "Logged only": "Low score. Saved, but not sent.",
  })[r.result];

// Flight watch posted its maps to the same channel.
const mapPost = { at: 20, after: 7, region: regions[0] };
const mapCount = Object.entries(SIDES)
  .map(([side, { label }]) => {
    const n = [...mapPost.region.tracks, ...traffic(mapPost.region)].filter((t) => t.side === side).length;
    return `${n} ${label.toLowerCase()}`;
  })
  .join(", ");
const ICONS = {
  ship: "M-9 2.5H9.5L6.5 8H-6.5ZM-6.5-1.5H-2.5V1.5H-6.5ZM-1.5-1.5H2.5V1.5H-1.5ZM4-5.5H7.5V1.5H4Z",
  plane:
    "M0-9.5C1.2-9.5 1.7-8 1.7-6.5V-2.6L9 2V4.2L1.7 1.9V5.9L4 7.7V9.2L0 8 -4 9.2V7.7L-1.7 5.9V1.9L-9 4.2V2L-1.7-2.6V-6.5C-1.7-8-1.2-9.5 0-9.5Z",
};
const BEATS = 5;
export function initNewsroom(root, { playback }) {
  const $ = (k) => root.querySelector(`[data-w="${k}"]`);
  const last = stories.length * BEATS - 1;
  let step = 3 * BEATS - 1,
    timer = null,
    shownArea = "",
    posted = "";
  $("pins").innerHTML = stories
    .map(
      (s) =>
        `<g data-pin="${s.id}"><g class="mark"><circle class="wave" r="${s.icon ? 27 : 20}"/><circle class="pin" r="${s.icon ? 15 : 8}"/>${s.icon ? `<path class="icon" d="${ICONS[s.icon]}"/>` : ""}<circle class="hit" r="17"/></g></g>`,
    )
    .join("");
  $("ticks").innerHTML = stories.map(() => "<i></i>").join("");
  const pins = [...$("pins").children],
    ticks = [...$("ticks").children],
    seek = $("seek");
  seek.max = stories.length;
  const life = initMapLife($("life"));

  // Move the map itself, and keep pins and the label the same size on screen.
  const svg = $("map"),
    tag = $("place");
  let camera = null,
    target = null,
    frame = 0;
  function aim(c) {
    camera = c;
    const k = c.w / WORLD.w;
    svg.setAttribute("viewBox", `${c.x} ${c.y} ${c.w} ${c.w * SHAPE}`);
    pins.forEach((pin, i) =>
      pin.setAttribute("transform", `translate(${stories[i].x} ${stories[i].y}) scale(${k})`),
    );
    life.size(k);
    const now = target.story,
      right = target.flip;
    tag.setAttribute("transform", `translate(${now.x} ${now.y}) scale(${k})`);
    const gap = (now.icon ? 25 : 18) * (svg.clientWidth < 600 ? 1.5 : 1);
    tag.setAttribute("x", right ? -gap : gap);
    tag.setAttribute("text-anchor", right ? "end" : "start");
  }
  function travel(story) {
    if (target?.story === story) return;
    const next = { ...view(story), story },
      k = next.w / WORLD.w,
      room = (tag.getComputedTextLength() + 56) * k;
    // Put the label on the left when it would cover another story or run off the map.
    next.flip =
      story.x > next.x + next.w * 0.62 ||
      stories
        .slice(0, story.id - 1)
        .some((o) => o.x > story.x && o.x < story.x + room && Math.abs(o.y - story.y) < 26 * k);
    const same = target && target.x === next.x && target.y === next.y;
    target = next;
    const way = next.flip ? -1 : 1;
    const label = [50, 90, 130, 170, 210]
      .filter((_, i) => i * 40 + 30 < tag.getComputedTextLength())
      .map((d) => ({ x: story.x + way * d * k, y: story.y }));
    life.clear([...stories.slice(0, story.id), ...label], k);
    cancelAnimationFrame(frame);
    if (!camera || same || matchMedia("(prefers-reduced-motion: reduce)").matches) return aim(view(story));
    const from = { ...camera },
      mid = (c) => ({ x: c.x + c.w / 2, y: c.y + c.w * SHAPE / 2 }),
      a = mid(from),
      b = mid(next),
      // Pull back further for longer trips, never past the edge of the world.
      lift = Math.hypot(b.x - a.x, b.y - a.y) * 0.5,
      began = performance.now();
    const go = (time) => {
      const t = Math.min(1, Math.max(0, (time - began) / 1100)),
        e = t * t * (3 - 2 * t),
        w = Math.min(WORLD.w, from.w + (next.w - from.w) * e + lift * Math.sin(Math.PI * e)),
        h = w * SHAPE;
      const x = a.x + (b.x - a.x) * e - w / 2,
        y = a.y + (b.y - a.y) * e - h / 2;
      aim(
        t === 1
          ? view(story)
          : { x: Math.max(0, Math.min(WORLD.w - w, x)), y: Math.max(0, Math.min(WORLD.h - h, y)), w },
      );
      if (t < 1) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
  }

  function draw(live = false) {
    const count = Math.floor(step / BEATS) + 1,
      beat = step % BEATS;
    const rows = review(count);
    const now = rows.at(-1);
    const done = beat === BEATS - 1;
    const settled = done ? rows : rows.slice(0, -1);
    root.dataset.topic = now.topic;
    pins.forEach((pin, i) => {
      const row = rows[i];
      pin.classList.toggle("shown", !!row);
      pin.classList.toggle("now", i === count - 1);
      pin.dataset.topic = stories[i].topic;
      pin.classList.toggle("quiet", !!settled[i] && settled[i].result !== "Sent");
    });
    tag.textContent = now.region;
    travel(stories[count - 1]);
    $("clock").textContent = clock(now.at);
    $("seen").textContent = count;
    $("sent").textContent = settled.filter((r) => r.result === "Sent").length;
    $("from").textContent = `${now.feed} · ${now.source}`;
    $("topic").textContent = now.topic;
    $("title").textContent = now.title;
    $("affects").textContent = now.affects || "no clear market";
    const checks = [
      ["Age", `${now.age} min`, `limit ${LIMITS.age}`, now.age <= LIMITS.age],
      [
        "Closest match",
        Math.round(100 * now.closest.match) + "%",
        `repeat at ${100 * LIMITS.match}%`,
        now.closest.match < LIMITS.match,
      ],
      [
        "Score",
        String(now.score),
        [...now.keywords.map(([w, p]) => `${w} +${p}`), now.trusted && `trusted source +${TRUSTED}`]
          .filter(Boolean)
          .join(", ") || "no keywords",
        now.score >= TRUSTED,
      ],
      [
        "Last alert",
        now.wait === null ? "None yet" : `${now.wait} min ago`,
        `${now.level} waits ${LIMITS.wait[now.level]}`,
        now.wait === null || now.wait >= LIMITS.wait[now.level],
      ],
    ];
    const stop = checks.findIndex((c) => !c[3]);
    [...$("checks").children].forEach((li, i) => {
      const [name, value, note, ok] = checks[i];
      const reached = stop < 0 || i <= stop;
      li.className = beat < i || !reached ? "waiting" : ok ? "ok" : "stop";
      li.innerHTML = `<i aria-hidden="true"></i><span>${name}<small>${note}</small></span><b>${beat < i ? "…" : reached ? value : "—"}</b>`;
    });
    const result = $("result");
    result.textContent = done ? why(now) : "Checking…";
    root.dataset.result = done ? (now.result === "Sent" ? "sent" : "held") : "checking";
    ticks.forEach((t, i) => {
      t.className = !settled[i] ? "" : settled[i].result === "Sent" ? "sent" : "held";
    });
    seek.value = count;
    seek.setAttribute("aria-valuetext", `Story ${count} of ${stories.length}: ${now.title}`);
    const chip = { Sent: "Alert", Repeat: "Repeat", "Too old": "Old", "Too soon": "Held", "Logged only": "Logged" };
    $("wire").innerHTML = areas
      .map((area) => {
        const fresh = rows.filter((r) => r.region === area).reverse();
        const list = [...fresh, ...earlier.filter((e) => e.region === area)].slice(0, 4);
        return `<section class="${now.region === area ? "on" : ""}"><h4>${area}${fresh.length ? `<b>${fresh.length} new</b>` : ""}</h4><ol>${list
          .map((item) => {
            const checking = item === now && !done;
            const state = item.result ? (checking ? "New" : chip[item.result]) : "";
            return `<li data-topic="${item.topic}"><p>${item.source}${state ? `<em data-state="${state}">${state}</em>` : ""}<time>${now.at - item.published || 1} min ago</time></p><span>${item.title}</span></li>`;
          })
          .join("")}</ol></section>`;
      })
      .join("");
    if (now.region !== shownArea) {
      shownArea = now.region;
      const panels = $("wire");
      panels.scrollTo({ left: panels.children[areas.indexOf(now.region)].offsetLeft - panels.offsetLeft, behavior: live ? "smooth" : "instant" });
    }
    const posts = settled
      .filter((r) => r.result === "Sent")
      .map((r) => ({ at: r.at, story: r }));
    if (settled.length >= mapPost.after) posts.push({ at: mapPost.at, map: true });
    posts.sort((x, y) => x.at - y.at);
    const key = posts.map((p) => p.at).join();
    if (key !== posted) {
      posted = key;
      const icon = `<span class="avatar" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5 18a1 1 0 1 0 2 0 1 1 0 0 0-2 0M5 11.5A7.5 7.5 0 0 1 12.5 19M5 5a14 14 0 0 1 14 14"/></svg></span>`;
      $("feed").innerHTML = posts
        .slice(-3)
        .map(({ at, map, story }) =>
          map
            ? `<li data-topic="Shipping">${icon}<div><p class="author">Flight watch <b>APP</b> <time>${clock(at)}</time></p><div class="embed with-map"><div><small>Aircraft map</small><strong>${mapPost.region.name}</strong><span>${mapCount}</span></div><img src="assets/map-${mapPost.region.id}.svg" alt="" width="720" height="378"></div></div></li>`
            : `<li data-topic="${story.topic}">${icon}<div><p class="author">News alerts <b>APP</b> <time>${clock(at)}</time></p><div class="embed"><small>${story.level} · ${story.topic}</small><strong>${story.title}</strong><span>${story.source} · could affect ${(story.affects || "no clear market").toLowerCase()}</span></div></div></li>`,
        )
        .join("");
      if (live) $("feed").lastElementChild?.classList.add("arrive");
    }
  }
  let tick = null,
    seen = null;
  function sail(time) {
    if (seen !== null) life.move(Math.min(60, time - seen));
    seen = time;
    tick = requestAnimationFrame(sail);
  }
  const control = playback(root, $("play"), {
    start() {
      seen = null;
      tick = requestAnimationFrame(sail);
      timer = setInterval(() => {
        step = Math.min(last, step + 1);
        draw(true);
        if (step === last) control.sync();
      }, 560);
    },
    stop() {
      clearInterval(timer);
      cancelAnimationFrame(tick);
    },
    finished: () => step === last,
    restart() {
      step = 0;
      draw();
    },
  });
  const show = (id) => {
    step = id * BEATS - 1;
    control.pause();
    draw();
  };
  seek.oninput = () => show(Number(seek.value));
  $("pins").onclick = (e) => {
    const pin = e.target.closest("[data-pin]");
    if (pin?.classList.contains("shown")) show(Number(pin.dataset.pin));
  };
  draw();
}
