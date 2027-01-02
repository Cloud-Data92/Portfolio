import { COLOR, VIEWS, WorldMap, asOf, unpack, colorOf, km, layerOf, plane } from "./map.js";

const $ = (s, el) => el.querySelector(s), $$ = (s, el) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ZONE = "America/New_York";
const low = (s) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)); // keeps "GPS"
const internet = (net) => `Iran’s internet is ${net.pct < 95 ? `down ${100 - net.pct}% from` : "about the same as"} the day before`;
const tally = (list) => { const n = new Map(); for (const x of list) n.set(x, (n.get(x) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([x]) => x); };
// Gets its own report: any Iranian aircraft, and Russian or Chinese ones that are military or heavy transports.
const watched = (a) => a.from === "Iran" || (a.s === "no" && (!!a.mil || /\b(IL-?76|IL-?62|AN-?124|A124|TU-?154|T154|TU-?204|T204)\b/i.test(`${a.code4 || ""} ${a.type}`)));
const FULL = 1800; // a recording shows a full update every 30 minutes
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ACT = { new: "New event", adds: "New source", held: "Repeat, held back", alert: "Alert sent", change: "Changed" };
const SIDE = { al: "Allied", no: "Non-allied", ne: "Other" };
const KIND = { strike: "Strike reported", blast: "Explosions heard only", alert: "Sirens or interceptions reported", other: "Ships, energy or flights" };
const USE = { kept: "Used", older: "Older", old: "Too old" };
const STRENGTH = ["", "Weak: channels or small sites only", "Some: 1 or 2 news outlets", "Strong: 3 or more news outlets"], RANK = ["", "Weak", "Some", "Strong"];
const meter = (level) => `<span class="meter l${level}"><i></i><i></i><i></i>${RANK[level]}</span>`;
const LAYERS = [["mal", "Allied military", "jet", "al"], ["mno", "Non-allied military", "alert", "no"], ["mne", "Other military", "jet", "ne"], ["cal", "Allied civilian", "liner", "al"], ["cno", "Non-allied civilian", "liner", "no"], ["cne", "Other civilian", "liner", "civ"], ["lost", "Last known position", "lost", "civ"], ["trails", "Flight trails", "trail", "civ"], ["st", "Strike reported in Iran", "full", "st"], ["ir", "Strike reported elsewhere", "full", "ir"], ["bl", "Explosions heard only", "open", "bl"], ["si", "Sirens or intercepts reported", "open", "si"], ["sf", "Siren feed, Israel", "dot", "si"], ["heat", "New satellite heat", "square", "heat"], ["quakes", "Earthquake, last 24 h", "quake", "quake"], ["gps", "Poor GPS signal", "ring", "gps"], ["ot", "Ships, energy and flights", "full", "ot"]];
const JET = "M9 1.5 10.4 6l6 5.4-4.9-.3.6 3.4L9 13.2l-3.1 1.3.6-3.4-4.9.3L7.6 6z", LINER = "M9 2.5 9.9 5v3l5.1 3v1.3L9.9 11l-.3 3 1.8 1.5v.9L9 15.8l-2.4.6v-.9L8.4 14l-.3-3L3 12.3V11l5.1-3V5z", MARK = "M1 5V1h4M13 1h4v4M17 13v4h-4M5 17H1v-4";
const icon = (k, c) => { const fill = `fill="${c}"`, line = `fill="none" stroke="${c}"`; return `<svg viewBox="0 0 18 18" aria-hidden="true">${{ jet: `<path d="${JET}" ${fill}/>`, alert: `<path d="${JET}" ${fill}/><circle cx="9" cy="9" r="8.2" ${line}/>`, liner: `<path d="${LINER}" ${fill}/>`, lost: `<path d="${JET}" ${line} stroke-dasharray="2 1.5"/>`, trail: `<path d="M2 15Q8 13 16 3" ${line} stroke-width="2"/>`, ship: `<path d="M9 2l3 4v9H6V6z" ${fill}/>`, full: `<path d="M9 4.5 13.5 9 9 13.5 4.5 9z" ${fill}/><path d="${MARK}" ${line}/>`, open: `<path d="M9 4.5 13.5 9 9 13.5 4.5 9z${MARK}" ${line} stroke-width="1.3"/>`, dot: `<circle cx="9" cy="9" r="7" ${fill} opacity=".25"/><circle cx="9" cy="9" r="2.5" ${fill}/>`, square: `<path d="M5 5h8v8H5z" ${fill}/>`, quake: `<path d="M1 9h4l2-6 3 12 2-6h5" ${line} stroke-width="1.5"/>`, ring: `<circle cx="9" cy="9" r="6" ${line} stroke-width="1.5"/>` }[k]}</svg>`; };
const WORDS = [[/\b(booms?|blasts?|explosions?)\b/i, "blast"], [/\bsirens?\b/i, "siren"], [/\bdrones?\b/i, "drone"]];
const stem = (w) => { w = w.toLowerCase(); for (const [r, s] of WORDS) if (r.test(w)) return s; return w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w; };
const marked = (p, words = p.words) => p.txt.split(/([^\w'’-]+)/).map((w) => (words.includes(stem(w)) ? `<mark>${esc(w)}</mark>` : esc(w))).join("");

const read = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error("No data"); return r.json(); };
export const loadMap = async (base) => {
  const geo = await read(new URL("map.json", base));
  // Roads and cities arrive a moment later, so the map shows up right away.
  geo.later = read(new URL("detail.json", base)).then((d) => { geo.more = unpack(d); }).catch(() => {});
  return geo;
};

const layout = (o) => `
  <header class="top"><div class="title"><b>${o.name}</b><span class="badge" data-m="badge"></span><p data-m="sub"></p></div>
    <nav class="switch" aria-label="View"><button type="button" data-view="map" aria-pressed="true">Map</button><button type="button" data-view="channel" aria-pressed="false">Discord posts</button><button type="button" data-view="trace" aria-pressed="false">Sources</button>${o.setup ? '<button type="button" data-view="setup" aria-pressed="false">Setup</button>' : ""}</nav></header>
  <dl class="counts" data-m="counts"></dl>
  <div class="mon-stage">
    <div class="legend" data-m="legend" hidden></div>
    <div class="mapbox"><canvas data-m="map" aria-label="Map of events, aircraft and signals"></canvas></div>
    <aside class="side" data-m="side"><div class="tabs" role="tablist" aria-label="Details">${[["hot", "Breaking"], ["events", "Validity"], ["feed", "Live feed"], ["ac", "Aircraft"]].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}">${n}</button>`).join("")}</div><button type="button" class="newpill" data-m="fresh" hidden></button><div class="list" data-m="list" role="tabpanel" tabindex="0"></div><button type="button" class="all" data-all-rows>Show all</button></aside>
    <div class="trace" data-m="trace" hidden></div>
    <div class="page" data-m="page" hidden></div>
  </div>
  <div class="areas-strip" data-m="areas"></div>
  <footer class="dock"><div class="views" role="group" aria-label="Go to an area"><button type="button" data-m="layers" aria-pressed="false">Layers</button>${Object.entries(VIEWS).map(([k, [n]]) => `<button type="button" data-go="${k}">${n}</button>`).join("")}<button type="button" data-zoom="1.6" aria-label="Zoom in">+</button><button type="button" data-zoom=".625" aria-label="Zoom out">−</button></div>
    <div class="clock"><button type="button" data-m="play">Play</button><button type="button" class="next" data-m="next">Next alert</button><span class="speed" role="group" aria-label="Speed">${[1, 2, 4].map((n) => `<button type="button" data-speed="${n}" aria-pressed="${n === 1}">${n}×</button>`).join("")}</span><div><svg data-m="bars" viewBox="0 0 540 26" preserveAspectRatio="none" aria-hidden="true"></svg><input data-m="range" type="range" step="1" aria-label="Time"></div><b data-m="now"></b></div></footer>`;

// For use inside a website: seals the monitor off from the page's own styles.
export async function embed(host, base, options) {
  const room = host.attachShadow({ mode: "open" }), root = document.createElement("div"), style = document.createElement("link");
  style.rel = "stylesheet"; style.href = new URL("monitor.css", base);
  const ready = new Promise((ok, no) => { style.onload = ok; style.onerror = no; });
  room.append(style, root);
  const [geo, data] = await Promise.all([loadMap(base), read(new URL("recording.json", base)), ready]);
  return startMonitor(root, geo, data, options);
}

// Draws the monitor inside root. The website and the downloaded app both use this.
export function startMonitor(root, geo, data, { playback, setup, name = "Event monitor" } = {}) {
  const NAME = name;
  root.classList.add("mon"); root.innerHTML = layout({ setup, name });
  const ui = Object.fromEntries($$("[data-m]", root).map((e) => [e.dataset.m, e])), stage = $(".mon-stage", root), phone = matchMedia("(max-width: 820px)");
  const time = (t) => new Date(t * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", ...(data.recorded ? { timeZone: ZONE } : {}) });
  const SPAN = data.span * 60, byId = new Map(), keyOf = (p) => p.src + "|" + p.txt, seen = new Set(), glow = new Set();
  const index = () => { byId.clear(); data.posts.forEach((p) => byId.set(p.id, p)); data.start = data.now - SPAN; for (const e of data.events) e.iran ??= false; data.events.forEach((e) => (e.posts = data.posts.filter((p) => p.ev === e.id))); };
  index(); data.posts.forEach((p) => seen.add(keyOf(p)));
  let T = data.now - (data.recorded ? 2400 : 0), // a recording opens on its last 40 minutes, when the map is full
    sel = null, tab = "hot", view = "map", open = null, last = "", control, hush = 0;

  // What was known about an event at time t. Strength counts who reported it, not whether it is true.
  const known = (e, t) => {
    const posts = e.posts.filter((p) => p.t <= t), count = (k) => new Set(posts.filter((p) => p.type === k).map((p) => p.src)).size, news = count("news"), channels = count("channel"), small = count("small");
    return { posts, news, channels, small, sources: news + channels + small, level: news >= 3 ? 3 : news ? 2 : 1, alert: posts.findLast((p) => p.act === "alert"), change: posts.find((p) => p.act === "change"), kind: ["strike", "blast", "alert"].find((k) => posts.some((p) => p.kind === k)) || e.kind, tags: tally(posts.flatMap((p) => p.tags || [])).slice(0, 3), by: posts.find((p) => p.by)?.by || "", held: posts.filter((p) => p.act === "held").length };
  };
  const border = [...geo.land.find((l) => l.n === "Iran").r].sort((a, b) => b.length - a.length)[0], inIran = (p) => { let hit = false; for (let i = 0, j = border.length - 1; i < border.length; j = i++) { const [x1, y1] = border[i], [x2, y2] = border[j]; if (y1 > p.la !== y2 > p.la && p.lo < ((x2 - x1) * (p.la - y1)) / (y2 - y1) + x1) hit = !hit; } return hit; };
  const down = (t) => data.feeds.filter((f) => f.down.some(([a, b]) => t >= a && t <= b));
  const flying = (t) => data.ac.map((a) => [a, plane(a, t)]).filter(([, p]) => p);
  const place = (p) => { let best = null; for (const c of geo.cities) { const d = km(p, { la: c[1], lo: c[2] }); if (!best || d < best[0]) best = [d, c]; } const [d, c] = best, a = Math.atan2((p.lo - c[2]) * Math.cos((c[1] * Math.PI) / 180), p.la - c[1]) * 180 / Math.PI; return d < 12 ? `over ${c[0]}` : `${Math.round(d)} km ${["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(((a + 360) % 360) / 45) % 8]} of ${c[0]}`; };
  const around = (s) => (s.ev ? flying(T).filter(([a, p]) => km(p, s.ev) < 160 && !map.hide.has((a.mil ? "m" : "c") + a.s)).sort((x, y) => y[0].mil - x[0].mil || km(x[1], s.ev) - km(y[1], s.ev)).slice(0, 4).map(([a, p]) => ({ ...p, n: a.n, d: km(p, s.ev) }))
    : (() => { const p = plane(s.ac, T); return p ? data.events.filter((e) => e.posts[0].t <= T).map((e) => ({ la: e.la, lo: e.lo, n: e.area + ", " + low(e.name), d: km(p, e) })).filter((r) => r.d < 400).sort((a, b) => a.d - b.d).slice(0, 3) : []; })());
  const map = new WorldMap(ui.map, geo, data, { T, known, time, around, pad: () => [14, 14, 14, 14], blocked: () => (data.recorded ? [[ui.map.clientWidth - 285, ui.map.clientHeight - 30, ui.map.clientWidth, ui.map.clientHeight]] : []) });

  // Alerts, worded and triggered like the real ones.
  const alerts = [];
  function queue() {
  alerts.length = 0;
  for (const e of data.events) alerts.push({ t: e.posts[0].t, kind: "first", ev: e });
  const shared = new Map(); // one post can set off several cities. They share one alert
  for (const p of data.posts.filter((p) => p.act === "alert")) {
    if (p.ev == null) { alerts.push({ t: p.t, kind: "story", post: p }); continue; }
    const e = data.events.find((e) => e.id === p.ev), same = shared.get(keyOf(p)); if (same) { same.also.push(e.area); continue; }
    const a = { t: p.t, kind: "breaking", ev: e, post: p, also: [] }; shared.set(keyOf(p), a); alerts.push(a);
  }
  // Sirens after 15 quiet minutes are a new wave, and each wave is one alert.
  let wave = null; for (const s of [...data.sirens].sort((a, b) => a.t - b.t)) { if (!wave || s.t - wave.end > 900) alerts.push((wave = { t: s.t, kind: "siren", end: s.end, parts: [] })); wave.end = Math.max(wave.end, s.end); wave.parts.push(s); }
  if (!data.events.length && !data.ac.length) return;
  const times = data.recorded ? Array.from({ length: Math.floor((SPAN + 60) / FULL) }, (_, i) => data.now - i * FULL).filter((t) => t > data.start + 60).reverse() : [data.now], told = new Map();
  for (const t of times) {
    const since = data.recorded ? t - FULL : data.start;
    for (const kind of ["update", "digest", "tracker"]) alerts.push({ t, since, kind });
    // An aircraft is reported again only if it moved 50 km or an hour passed.
    for (const a of data.ac.filter(watched).slice(0, 5)) { const p = plane(a, t), was = told.get(a); if (p && !p.lost && (!was || t - was.t > 3600 || km(p, was) > 50)) { told.set(a, { la: p.la, lo: p.lo, t }); alerts.push({ t, kind: "aircraft", ac: a }); } }
    const gone = data.ac.filter((a) => watched(a) && plane(a, t)?.lost && !(data.recorded && plane(a, since)?.lost)); if (gone.length) alerts.push({ t, kind: "lost", gone });
  }
  for (let i = alerts.length; i--; ) if (alerts[i].t < data.start) alerts.splice(i, 1);
  alerts.sort((a, b) => a.t - b.t);
  }
  queue();
  const BREAKING = ["breaking", "story", "siren"], urgent = (a) => BREAKING.includes(a.kind);
  const grown = (a) => { const P = a.parts.filter((s) => s.t <= T), where = new Map(); for (const s of P) for (const [k, n] of Object.entries(s.areas || {})) where.set(k, (where.get(k) || 0) + n); return { places: new Set(P.flatMap((s) => s.pts.map(String))).size, end: Math.min(T, Math.max(a.t, ...P.map((s) => s.end))), areas: [...where].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([n]) => n), kinds: [...new Set(P.flatMap((s) => Object.keys(s.kinds || {})))] }; };
  const names = (list) => (list.length > 6 ? list.slice(0, 6).join(", ") + ` and ${list.length - 6} more` : list.join(", "));
  const BOXES = { Israel: [29.5, 33.3, 34.2, 35.7], "Jordan and Syria": [29.3, 37, 35.8, 41], Iraq: [30, 37.2, 41, 45.4], Iran: null, "Gulf states": [24, 27.1, 48, 58] };
  const inBox = (p, b) => (b ? p.la >= b[0] && p.la <= b[1] && p.lo >= b[2] && p.lo <= b[3] : inIran(p));
  const jump = (e) => `<button type="button" data-show="ev:${e.id}">${esc(e.area)}</button>`;
  const head = (i, c, text) => `<h5>${icon(i, c)}${text}</h5>`;
  const seenBy = (q) => `${q.news} news, ${plural(q.channels, "channel")}${q.small ? `, ${plural(q.small, "small site")}` : ""}`;
  // When an event moved up the ranking, from the reports themselves.
  const climbs = (e, t) => { const out = []; let level = 0; for (const p of e.posts) { if (p.t > t) break; const n = known(e, p.t).level; if (n > level) { out.push([n, p.t]); level = n; } } return out; };
  const AREAMAPS = Object.values(VIEWS).map(([n, b], i) => [i ? n : "Region overview", b]);
  const SAID = [["Strikes, blasts and fires", /\b(strikes?|struck|airstrikes?|hit|bomb\w*|explosions?|blasts?|impact\w*|fire)\b/i, "full", "st"], ["Missiles, sirens and air defense", /\b(missiles?|sirens?|intercept\w*|drones?|air defen[cs]e|launch\w*|shot down|alerts?)\b/i, "open", "si"], ["Ships, flights and everything else", /./, "full", "ot"]];
  const dms = (v, [u, d]) => { const n = Math.round(Math.abs(v) * 3600); return `${Math.floor(n / 3600)}°${String(Math.floor(n / 60) % 60).padStart(2, "0")}'${String(n % 60).padStart(2, "0")}"${v < 0 ? d : u}`; }, spot = (p) => `${p.la.toFixed(3)}, ${p.lo.toFixed(3)} (${dms(p.la, "NS")} ${dms(p.lo, "EW")})`;
  const GULF = ["Jordan", "Egypt", "Saudi Arabia", "UAE", "Qatar", "Bahrain", "Kuwait", "Oman"];
  function sections(a) {
    const t = a.t, since = a.since ?? data.start, ago = data.recorded ? "since the last update" : "in the last 3 hours", all = data.events.map((e) => [e, known(e, t)]).filter(([, q]) => q.posts.length).sort((x, y) => y[1].posts.at(-1).t - x[1].posts.at(-1).t), air = flying(t).filter(([, p]) => !p.lost), before = flying(since).filter(([, p]) => !p.lost), bad = down(t);
    const hits = all.filter(([e]) => e.kind !== "other"), most = (x, y) => y[1].news * 3 + y[1].channels - x[1].news * 3 - x[1].channels, kinds = (k) => hits.filter(([, q]) => q.kind === k).length;
    if (a.kind === "update") {
      const waves = data.sirens.filter((s) => s.t <= t && s.end > since), towns = new Set(waves.flatMap((s) => s.pts.map(String))).size, where = new Map(); for (const s of waves) for (const [k, n] of Object.entries(s.areas || {})) where.set(k, (where.get(k) || 0) + n);
      const mil = air.filter(([x]) => x.mil || watched(x)).sort(([x], [y]) => watched(y) - watched(x) || ["USA", "Israel"].includes(y.from) - ["USA", "Israel"].includes(x.from) || GULF.includes(y.from) - GULF.includes(x.from)), non = air.filter(([x]) => watched(x)), jammed = air.filter(([x]) => x.gps).length;
      const lead = all.filter(([, q]) => q.posts.at(-1).t > since).flatMap(([e, q]) => { const p = q.posts.findLast((p) => p.type === "news" && p.t > since) || q.posts.at(-1); return [[e, q, p]]; }).filter(([, , p], i, L) => L.findIndex((x) => x[2].txt === p.txt) === i).slice(0, 10);
      const close = (p) => hits.map(([e]) => [km(p, e), e]).sort((m, n) => m[0] - n[0])[0];
      return (!data.feeds.some((f) => f.n === "Tzeva Adom") ? "" : head("dot", COLOR.si, "Sirens in Israel") + (bad.some((f) => f.n === "Tzeva Adom") ? "<p>The siren feed isn’t answering. That doesn’t mean all clear.</p>" : towns ? `<p><b>${towns} places</b> ${ago}. Latest ${time(Math.min(t, Math.max(...waves.map((s) => s.end))))}.</p><p>Areas: ${esc([...where].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([n]) => n).join(", "))}</p>` : `<p>None ${ago}.</p>`)) +
        head("trail", COLOR.al, "New reports, newest first") + `<ul class="news">${lead.map(([, q, p]) => `<li>${link(p, `<b>${esc(p.txt)}</b>`)}<small>${esc(p.src)} · ${time(p.t)} · ${q.sources > 1 ? `similar report from ${q.sources} sources` : "single source"}</small></li>`).join("") || "<li>Nothing new.</li>"}</ul>` +
        head("full", COLOR.st, "Reported strikes and explosions") + (hits.length ? `<p>${plural(kinds("strike"), "strike")} reported, ${kinds("blast")} explosions heard only, ${kinds("alert")} sirens or interceptions. Most reported: ${[...hits].sort(most).slice(0, 4).map(([e]) => jump(e)).join(", ")}. Details are in the tracker below.</p>` : "<p>None found.</p>") +
        head("liner", COLOR.al, "Aircraft, Iran to Israel") + `<p><b>${air.length} airborne</b>, ${air.filter(([x]) => x.mil).length} military. Non-allied: <b>${non.length}</b></p><p class="areas">${Object.entries(BOXES).map(([n, b]) => { const c = air.filter(([, p]) => inBox(p, b)).length, d = c - before.filter(([, p]) => inBox(p, b)).length; return `<span>${n} <b>${c}</b>${d && data.recorded ? ` (${d > 0 ? "+" : "−"}${Math.abs(d)})` : ""}</span>`; }).join("")}</p><ul class="planes">${mil.slice(0, 12).map(([x, p]) => { const c = watched(x) && close(p); return `<li>${icon(watched(x) ? "alert" : "jet", COLOR[x.s])}<span><button type="button" data-show="ac:${data.ac.indexOf(x)}">${esc(x.n)}</button> ${esc(x.type || "type not sent")}, ${esc(x.from)}, ${p.alt ? p.alt.toLocaleString() + " ft" : "height not sent"}, ${p.la.toFixed(1)}N ${p.lo.toFixed(1)}E, ${esc(place(p))}${c ? `<br>${Math.round(c[0])} km from reports in ${esc(c[1].area)} (distance only, no proven link)` : ""}</span></li>`; }).join("")}</ul><small>Area counts are approximate. Strike aircraft usually fly with trackers off, and coverage inside Iran is thin.</small>` +
        head("quake", COLOR.quake, "Other signals") + `<ul class="dots">${(() => { const net = data.nets ? data.nets.findLast((n) => n.t <= t) : data.net; return net ? `<li>${internet(net)}</li>` : ""; })()}${data.heat.pts.length && t >= data.heat.pass ? `<li>Satellite heat: ${plural(data.heat.pts.length, "new hot spot")}. Fires and gas flares look the same.</li>` : ""}<li>Earthquakes: ${data.quakes.filter((q) => q[3] < t).map((q) => `M${q[2].toFixed(1)} at ${time(q[3])}`).join(", ") || "none"}</li>${jammed ? `<li>${plural(jammed, "plane")} sending poor GPS, possible jamming</li>` : ""}</ul>` +
        `<small class="end">Automated, check sources. Feeds: ${["news", "channel", "aircraft"].map((k) => [k, data.feeds.filter((f) => f.type === k)]).filter(([, f]) => f.length).map(([k, f]) => `${{ news: "news", channel: "channels", aircraft: "aircraft" }[k]} ${f.filter((x) => !bad.includes(x)).length}/${f.length}`).join(" · ")}${bad.length ? ` · down: ${esc(bad.map((f) => f.n).join(", "))}` : ""}</small>`;
    }
    if (a.kind === "digest") {
      const fresh = (p) => p.type === "channel" && p.t <= t && p.t > since, items = all.flatMap(([, q]) => { const c = q.posts.filter(fresh), p = c.at(-1); return p ? [{ p, also: [...new Set(c.map((x) => x.src))].filter((n) => n !== p.src) }] : []; }).filter((x, i, L) => L.findIndex((y) => y.p.txt === x.p.txt) === i);
      items.push(...data.posts.filter((p) => fresh(p) && p.ev == null && !p.copy).reverse().map((p) => ({ p, also: [] })));
      const shown = items.slice(0, 16).sort((x, y) => y.p.t - x.p.t), used = new Set(), held = data.posts.filter((p) => p.act === "held" && p.t <= t && p.t > since).length;
      return `<p class="soft">${items.length > shown.length ? `${shown.length} of ${items.length} posts` : plural(shown.length, "post")} ${ago}. Unverified.${held ? ` ${plural(held, "repeat")} held back.` : ""}</p>` + SAID.map(([n, test, i, c]) => { const L = shown.filter((x) => !used.has(x) && test.test(x.p.txt) && used.add(x)); return L.length ? head(i, COLOR[c], n) + L.map((x) => `<div class="said"><small><b>${time(x.p.t)}</b> · ${esc(x.p.src)}</small><p>${link(x.p, esc(x.p.txt))}</p>${x.also.length ? `<small>Also posted by ${esc(names(x.also))}</small>` : ""}</div>`).join("") : ""; }).join("");
    }
    if (a.kind === "tracker") {
      const was = new Map(data.events.map((e) => [e, known(e, since)]).filter(([, q]) => q.posts.length)), changed = all.filter(([, q]) => q.change && q.change.t > since), isNew = data.recorded ? hits.filter(([e]) => !was.has(e)) : [], other = all.length - hits.length;
      const moved = data.recorded ? hits.flatMap(([e, q]) => { const w = was.get(e); return w ? [...(q.level > w.level ? [[e, w.level === 1 ? "news outlets now report it" : "now widely reported"]] : []), ...(q.kind === "strike" && w.kind !== "strike" ? [[e, "now a reported strike"]] : [])] : []; }) : [];
      const line = ([e, q]) => { const p = q.posts.find((p) => p.type === "news" && p.url) || q.posts.find((p) => p.url); return `<div class="said"><p>${jump(e)} ${e.kind === "other" ? esc(low(e.name)) : KIND[q.kind].toLowerCase()} · ${seenBy(q)}</p><small>${[q.tags.length ? "mentions " + esc(q.tags.join(", ")) : "", q.by ? "blamed on " + q.by : "", time(q.posts[0].t) + (q.posts.at(-1).t - q.posts[0].t > 120 ? " to " + time(q.posts.at(-1).t) : ""), p ? link(p, "source") : ""].filter(Boolean).join(" · ")}</small></div>`; };
      return `<p><b>${plural(kinds("strike"), "strike")}, ${kinds("blast")} blasts only, ${kinds("alert")} sirens or interceptions${other ? `, ${other} other` : ""}</b></p><p class="soft">City or area level. Strength counts who reports it, not whether it’s true.</p>` +
        (isNew.length || moved.length || changed.length ? head("open", "#5fd6a4", "Changed since the last tracker") + (isNew.length ? `<p><b>New:</b> ${isNew.map(([e]) => jump(e)).join(", ")}</p>` : "") + moved.map(([e, w]) => `<p>${jump(e)}: ${w}</p>`).join("") + changed.map(([e, q]) => `<div class="said"><p>${esc(q.change.txt)}</p><small>${jump(e)} · ${esc(q.change.src)} · ${time(q.change.t)}</small></div>`).join("") : "") +
        [3, 2, 1].map((l) => [STRENGTH[l], all.filter(([, q]) => q.level === l).sort(most)]).filter(([, L]) => L.length).map(([n, L]) => `<h5>${n} <span>${L.length}</span></h5>` + L.map(line).join("")).join("");
    }
    if (a.kind === "aircraft") {
      const x = a.ac, p = plane(x, t), near = hits.map(([e, q]) => [km(p, e), e, q]).sort((m, n) => m[0] - n[0]).slice(0, 3), first = x.first || x.pts[0], ids = [x.n, x.reg].filter((i) => i && i.length >= 5), named = near.flatMap(([, , q]) => q.posts).find((p) => ids.some((i) => p.txt.toLowerCase().includes(i.toLowerCase())));
      return `<h5>Aircraft</h5><p>${esc(x.type || "Type not sent")}<br>Callsign ${esc(x.n)}${x.reg ? ` · registration ${esc(x.reg)}` : ""}${x.code ? ` · code ${esc(x.code)}` : ""}</p><h5>Country of origin</h5><p>${esc(x.from)}, from its registered transponder code${x.op ? `<br>Operator: ${esc(x.op)}` : ""}<br>${x.mil ? "Flagged military" : "Civilian-registered"}</p><h5>Last reported position</h5><p>${spot(p)}<br><b>${esc(place(p))}</b><br>${p.alt ? p.alt.toLocaleString() + " ft" : "Height not sent"}${x.gs ? `, ${Math.round(x.gs)} knots` : ""}, heading ${Math.round((p.h + 360) % 360)}°<br>First seen ${time(first[0])}, ${esc(place({ la: first[1], lo: first[2] }))}</p><h5>Did it hit anything?</h5><p>${named ? `${esc(named.src)} names it: ${link(named, esc(named.txt))}` : "No public report ties this aircraft to a strike. Tracking data can’t show whether it fired."}</p>${near.length ? `<h5>Nearest reports, not linked to it</h5><ul class="dots">${near.map(([d, e, q]) => `<li>${jump(e)} · ${Math.round(d)} km away · ${KIND[q.kind].toLowerCase()}, first at ${time(q.posts[0].t)} · ${plural(q.sources, "source")}</li>`).join("")}</ul><small>Distances are to the city center, not the exact place.</small>` : ""}`;
    }
    if (a.kind === "lost") return `<ul class="dots">${a.gone.map((x) => { const p = plane(x, x.lost); return `<li><b>${esc(x.n)}</b>, ${SIDE[x.s].toLowerCase()} ${esc(x.type.toLowerCase())}. Last seen ${time(x.lost)}, ${esc(place(p))}.</li>`; }).join("")}</ul><small class="end">It may have landed, left coverage or switched off its tracker.</small>`;
    if (a.kind === "first") {
      // One post per event. It keeps itself up to date as more sources report.
      const q = known(a.ev, T), p = q.posts.at(-1) || a.ev.posts[0], older = q.posts.slice(0, -1).reverse().slice(0, 3);
      return `<p class="big">${link(p, esc(p.txt))}</p><p><small>${esc(p.src)} · ${time(p.t)}</small></p><p class="tally">${[...new Set(q.posts.map((x) => x.src))].map((n) => `<i title="${esc(n)}"></i>`).join("")}<span><b>${plural(q.sources, "source")}</b>${q.posts.length > 1 ? ` since ${time(q.posts[0].t)}` : ", first report"}</span>${meter(q.level)}</p>${older.length ? `<ul class="older">${older.map((x) => `<li><time>${time(x.t)}</time> ${esc(x.txt)}</li>`).join("")}</ul>` : ""}${signs(a, q)}`;
    }
    if (a.kind === "siren") { const w = grown(a); return `<p class="big">${plural(w.places, "place")} since ${time(a.t)}</p><p>Latest ${time(w.end)}${w.kinds.length ? `. ${esc(w.kinds.join(", "))}` : ""}.</p><p>Areas: ${esc(w.areas.join(", "))}</p><small>From Tzeva Adom, by town.</small>`; }
    if (a.kind === "story") return `<p class="big">${link(a.post, esc(a.post.txt))}</p><p><small>${esc(a.post.src)} · ${time(a.t)}</small></p><p class="soft">${plural(a.post.who.length, "source")} inside 25 minutes. Early and unverified.</p><small>${esc(names(a.post.who))}</small>`;
    const q = known(a.ev, T), then = known(a.ev, a.t), near = [...new Set(then.posts.filter((p) => p.t > a.t - 1500 && p.type !== "small").map((p) => p.src))], again = a.ev.posts.filter((p) => p.act === "alert" && p.t < a.t);
    return `<p class="big">${link(a.post, esc(a.post.txt))}</p><p><small>${esc(a.post.src)} · ${time(a.t)}</small></p><p class="soft">${plural(near.length, "source")} inside 25 minutes${q.sources > near.length ? `, ${q.sources} in all` : ""}. Widely reported, still unverified.</p><p class="rank">${meter(q.level)} ${seenBy(q)}</p><small>${esc(names(near))}</small>${a.also.length ? `<p>Also named: ${esc(a.also.join(", "))}</p>` : ""}${again.length ? `<p>Also breaking here at ${again.slice(-3).map((p) => time(p.t)).join(", ")}</p>` : ""}${signs(a, then)}`;
  }
  // Worded from the last 25 minutes only, so sirens aren't called a strike because one was reported earlier or later.
  const justNow = (a) => { const P = a.ev.posts.filter((p) => p.t <= a.t && p.t > a.t - 1500), k = ["strike", "blast", "alert"].find((k) => P.some((p) => p.kind === k)); return { strike: "strike reported", blast: "explosions heard", alert: "sirens or missiles reported" }[k] || low(a.ev.name); };
  const signs = (a, q) => `<p class="could">${[q.by ? `Blamed on ${q.by}` : "", q.tags.length ? `Mentions ${esc(q.tags.join(", "))}` : "", `Could affect ${esc(low(a.ev.could))}`].filter(Boolean).join(" · ")}</p>`;
  // The same alerts as short rows beside the map, newest first.
  function alertRow(a) {
    const label = TITLE[a.kind](a), top = `<div><b class="${urgent(a) ? "hot" : "warm"}">${label}</b><time>${time(a.t)}</time></div>`, rank = (q) => `<small class="rank">${meter(q.level)} ${seenBy(q)}</small>`;
    if (a.kind === "siren") { const w = grown(a); return `<button type="button" class="post alert" data-go="israel">${top}<p>${plural(w.places, "place")}. ${esc(w.areas.slice(0, 4).join(", "))}</p></button>`; }
    if (a.kind === "story") return `<div class="post alert">${top}<p>${link(a.post, esc(a.post.txt))}</p><small>${esc(names(a.post.who))}</small></div>`;
    const p = a.post || a.ev.posts[0]; return `<button type="button" class="post alert" data-show="ev:${a.ev.id}">${top}<p>${esc(p.txt)}</p>${rank(known(a.ev, T))}</button>`;
  }
  const TITLE = { first: (a) => { const q = known(a.ev, T); return `${q.change ? "Changed" : a.ev.kind === "other" ? "New" : "New location"}: ${esc(a.ev.area)}`; }, update: (a) => `${data.recorded ? "Full update" : "Latest update"}, ${time(a.t)}`, digest: () => "Channel digest", tracker: () => "Event tracker", aircraft: (a) => `Non-allied aircraft: ${esc(a.ac.n)}`, lost: () => "Signal lost", breaking: (a) => `Breaking: ${esc(a.ev.area)}, ${esc(justNow(a))}`, story: (a) => `Breaking: ${a.post.who.length} sources reporting`, siren: () => "Breaking: sirens in Israel" };
  const actions = (a) => (a.ev ? `<footer><button type="button" data-show="ev:${a.ev.id}">Show on map</button><button type="button" data-trace="${a.ev.id}">Trace it back</button></footer>` : a.ac ? `<footer><button type="button" data-show="ac:${data.ac.indexOf(a.ac)}">Show on map</button></footer>` : "");
  function message(a, i, first) {
    const maps = a.kind === "update" ? `<div class="maps">${AREAMAPS.map(([n], m) => `<button type="button" data-area="${m}"><canvas class="pic" data-pic="${i}" data-map="${m}"></canvas><span>${n}</span></button>`).join("")}</div>` : a.ev || a.ac || a.kind === "siren" ? `<canvas class="pic tall" data-pic="${i}" role="img" aria-label="Map for this alert"></canvas>` : "";
    return `<article class="msg" data-msg="${i}">${first ? `<div class="from"><i class="face">${icon("full", COLOR.st)}</i><b>${NAME}</b><span>APP</span><time>${data.recorded ? "Jan 1" : "Today"} at ${time(a.t)}</time></div>` : ""}<div class="card ${a.kind}${a.kind === "first" && known(a.ev, T).change ? " changed" : ""}"><header><b>${TITLE[a.kind](a)}</b></header>${sections(a)}${maps}${actions(a)}</div></article>`;
  }
  function picture1(c) {
    const a = alerts[c.dataset.pic]; if (!a) return;
    if (c.dataset.map) return void new WorldMap(c, geo, data, { still: true, T: a.t, known, time, box: AREAMAPS[c.dataset.map][1] });
    const t = a.kind === "first" || a.kind === "siren" ? T : a.t, o = a.ev || (a.ac && plane(a.ac, t)), d = a.ev ? 3 : 4; // an event post keeps its map current
    new WorldMap(c, geo, data, { still: true, T: t, known, time, sel: a.ev ? { ev: a.ev } : a.ac ? { ac: a.ac } : null, box: o ? [o.la - d * 0.5, o.la + d * 0.5, o.lo - d, o.lo + d] : VIEWS[a.kind === "siren" ? "israel" : "region"][1] });
  }
  // Maps are drawn as they come into view, so a long channel stays quick.
  const eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting) { eye.unobserve(e.target); picture1(e.target); } }, { root: ui.list, rootMargin: "400px" });

  const chip = (p) => (ACT[p.act] ? `<span class="chip ${p.act}">${ACT[p.act]}</span>` : "");
  const link = (p, text) => (/^https?:\/\//.test(p.url || "") ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text);
  const voice = (p) => { const m = p.src.match(/^(.*?) \((.*)\)$/); return `<span class="who ${p.type}"><b>${esc(m ? m[1] : p.src)}</b> ${esc(m ? m[2] : { news: "news outlet", small: "small site" }[p.type] || p.type)}</span>`; };
  const post = (p) => `<div class="post${glow.has(keyOf(p)) ? " glow" : ""}"><div>${voice(p)}<time>${time(p.t)}</time></div><p>${link(p, marked(p))}</p>${chip(p)}</div>`;
  const near = (s) => { const r = around(s); return r.length ? `<h6>Nearby</h6><ul>${r.map((x) => `<li>${esc(x.n)}, ${Math.round(x.d)} km</li>`).join("")}</ul><small>Distance only. Nearby does not mean connected.</small>` : ""; };
  function detail() {
    const back = '<button type="button" class="back" data-back>← Back</button>';
    if (sel.ev) {
      const e = sel.ev, q = known(e, T); if (!q.posts.length) return `${back}<h4>${esc(e.area)}</h4><p>Nobody has reported this yet at ${time(T)}.</p>`;
      return `${back}<h4>${esc(e.area)}</h4><p class="sub">${esc(e.kind === "other" ? e.name : KIND[q.kind])}</p><dl><dt>Could affect</dt><dd class="could">${esc(e.could)}</dd>${q.by ? `<dt>Blamed on</dt><dd>${q.by}</dd>` : ""}${q.tags.length ? `<dt>Mentions</dt><dd>${esc(q.tags.join(", "))}</dd>` : ""}<dt>Validity</dt><dd>${meter(q.level)}</dd><dt>Sources</dt><dd>${seenBy(q)}</dd><dt>Moved up</dt><dd>${climbs(e, T).map(([n, t]) => `${RANK[n]} ${time(t)}`).join(", ")}</dd><dt>First post</dt><dd>${time(q.posts[0].t)}</dd><dt>Alert</dt><dd>${q.alert ? "Sent " + time(q.alert.t) : "Not sent"}</dd>${q.change ? `<dt>Changed</dt><dd class="good">${time(q.change.t)}</dd>` : ""}<dt>Marker</dt><dd>${e.la.toFixed(2)}, ${e.lo.toFixed(2)}, center of the area</dd></dl><button type="button" class="go" data-trace="${e.id}">Trace it back</button>${near(sel)}<h6>Posts, newest first</h6>${[...q.posts].reverse().map(post).join("")}<small class="end">From headlines and posts, not verified. The marker is the city center, not the exact place.</small>`;
    }
    const a = sel.ac, p = plane(a, T); if (!p) return `${back}<h4>${esc(a.n)}</h4><p>Not in the air at ${time(T)}.</p>`;
    return `${back}<h4>${esc(a.n)}</h4><p class="sub">${esc(a.type || "Type not sent")}</p><dl><dt>Side</dt><dd>${SIDE[a.s]}, ${a.mil ? "military" : "civilian"}${a.from ? ", " + esc(a.from) : ""}</dd><dt>${p.lost ? "Last seen" : "Position"}</dt><dd>${p.lost ? time(p.seen) + ", " : ""}${esc(place(p))}</dd><dt>Height</dt><dd>${p.alt ? p.alt.toLocaleString() + " ft" : "Not sent"}</dd></dl>${p.lost ? "<p>It may have landed, left coverage or switched off its tracker.</p>" : ""}${a.raw?.length ? `<h6>What each feed said</h6><table><tr><th>Feed</th><th>Age</th><th>Height</th><th></th></tr>${a.raw.map((r) => `<tr class="${r.use}"><td>${esc(r.feed)}</td><td>${r.age} s</td><td>${r.alt.toLocaleString()}</td><td>${USE[r.use]}</td></tr>`).join("")}</table><small>The newest position is used. Anything over two minutes old is ignored.</small>` : ""}${near(sel)}`;
  }
  const dot = (c, hollow) => `<i style="border-color:${c};${hollow ? "" : `background:${c}`}"></i>`;
  function panel(force) {
    $$("[data-tab]", root).forEach((b) => b.setAttribute("aria-selected", !sel && b.dataset.tab === tab));
    const y = ui.list.scrollTop;
    if (view === "channel") {
      // Like a chat: oldest first, and new posts arrive at the bottom. Only posts that changed are rebuilt.
      const A = alerts.map((a, i) => [a, i]).filter(([a]) => a.t <= T), stay = ui.list.scrollHeight - y - ui.list.clientHeight > 60 && !force, top = (n) => !n || A[n][0].t - A[n - 1][0].t > 300;
      if (force || !$(".hello", ui.list)) { eye.disconnect(); ui.list.innerHTML = `<p class="hello"><b># alerts</b>${data.recorded ? "What the app sends to Discord for this recording, set to a full update every 30 minutes." : "The last 3 hours, as they read on Discord."} Each event gets one post that updates itself.</p><p class="empty">Nothing yet. Press Play.</p>`; }
      const old = new Map($$("[data-msg]", ui.list).map((e) => [e.dataset.msg, e])); let at = $(".hello", ui.list);
      A.forEach(([a, i], n) => {
        const text = message(a, i, top(n)); let e = old.get(String(i)); old.delete(String(i));
        if (!e || e.source !== text) { const box = document.createElement("template"); box.innerHTML = text; const fresh = box.content.firstChild; fresh.source = text; e ? e.replaceWith(fresh) : at.after(fresh); e = fresh; $$("[data-pic]", e).forEach((c) => eye.observe(c)); }
        at = e;
      });
      old.forEach((e) => e.remove()); $(".empty", ui.list).hidden = !!A.length;
      const go = A.length && (force ? A.findLast(([a]) => urgent(a) && a.kind !== "story") : null) || (A.length ? A[A.findLastIndex((_, n) => top(n))] : null), target = go && $(`[data-msg="${go[1]}"]`, ui.list);
      ui.list.scrollTop = stay || !target ? y : target.offsetTop - 8; follow();
      return;
    }
    if (sel) ui.list.innerHTML = `<div class="detail">${detail()}</div>`;
    else if (tab === "hot") ui.list.innerHTML = alerts.filter((a) => a.t <= T && (urgent(a) || (a.kind === "first" && a.ev.kind !== "other"))).reverse().slice(0, 80).map(alertRow).join("") || `<p class="empty">${data.waiting ? "Checking the news now. This takes up to half a minute." : "Nothing breaking right now."}</p>`;
    else if (tab === "feed") ui.list.innerHTML = data.posts.filter((p) => p.t <= T && !p.copy).reverse().slice(0, 120).map((p) => (p.ev == null ? post(p) : `<button type="button" class="post${glow.has(keyOf(p)) ? " glow" : ""}" data-show="ev:${p.ev}"><div>${voice(p)}<time>${time(p.t)}</time></div><p>${esc(p.txt)}</p></button>`)).join("") || `<p class="empty">${data.waiting ? "Checking the news now. This takes up to half a minute." : "No posts in the last 3 hours."}</p>`;
    else if (tab === "events") {
      const E = data.events.map((e) => [e, known(e, T)]).filter(([, q]) => q.posts.length).sort((a, b) => b[1].news * 3 + b[1].channels - a[1].news * 3 - a[1].channels || b[1].posts.at(-1).t - a[1].posts.at(-1).t), top = Math.max(1, ...E.map(([, q]) => q.sources));
      const row = ([e, q], i) => `<button type="button" class="row rankrow" data-show="ev:${e.id}">${dot(colorOf(asOf(e, q)), q.kind !== "strike" && q.kind !== "other")}<span><b>${esc(e.area)}</b> ${e.kind === "other" ? esc(low(e.name)) : KIND[q.kind].toLowerCase()}<span class="bar" aria-hidden="true">${[["n", q.news], ["c", q.channels], ["s", q.small]].map(([k, n]) => `<i class="${k}" style="width:${(100 * n) / top}%"></i>`).join("")}</span><small>${seenBy(q)} · ${time(q.posts[0].t)}${q.posts.length > 1 ? " to " + time(q.posts.at(-1).t) : ""}</small>${q.tags.length || q.by ? `<small>${[q.tags.length ? "Mentions " + esc(q.tags.join(", ")) : "", q.by ? "blamed on " + q.by : ""].filter(Boolean).join(" · ")}</small>` : ""}${(() => { const c = climbs(e, T); return c.length > 1 ? `<small class="up">Moved up: ${c.map(([n, t]) => `${RANK[n]} ${time(t)}`).join(", ")}</small>` : ""; })()}</span></button>`;
      ui.list.innerHTML = `<p class="key">Ranked by who reports it, not whether it’s true. <span><i class="n"></i>News outlets</span><span><i class="c"></i>Channels</span><span><i class="s"></i>Small sites</span></p>` + [3, 2, 1].map((l) => [l, E.filter(([, q]) => q.level === l)]).filter(([, L]) => L.length).map(([l, L]) => `<h6 class="split">${meter(l)} ${STRENGTH[l].split(": ")[1]} <b>${L.length}</b></h6>${L.map(row).join("")}`).join("") || '<p class="empty">Nothing to rank right now.</p>';
    }
    else ui.list.innerHTML = flying(T).sort(([a, p], [b, q]) => b.mil - a.mil || (b.s === "no") - (a.s === "no") || !!p.lost - !!q.lost || a.n.localeCompare(b.n)).slice(0, 160).map(([a, p]) => `<button type="button" class="row" data-show="ac:${data.ac.indexOf(a)}">${dot(a.s === "ne" && !a.mil ? COLOR.civ : COLOR[a.s], p.lost)}<span><b>${esc(a.n)}</b> ${esc(a.type)}<small>${SIDE[a.s]}, ${a.mil ? "military" : "civilian"}, ${p.lost ? "last seen " + time(p.seen) : p.alt ? p.alt.toLocaleString() + " ft" : "height not sent"}</small></span></button>`).join("") || '<p class="empty">No aircraft right now.</p>';
    ui.list.scrollTop = force ? 0 : y;
  }

  // In the channel, the map goes to whatever post is being read.
  let reading = null;
  function follow() {
    if (view !== "channel" || phone.matches) return;
    const mid = ui.list.scrollTop + ui.list.clientHeight * 0.35, m = $$("[data-msg]", ui.list).findLast((e) => e.offsetTop <= mid) || $("[data-msg]", ui.list);
    if (!m || m.dataset.msg === reading) return;
    reading = m.dataset.msg; const a = alerts[reading];
    map.sel = a.ev ? { ev: a.ev } : a.ac ? { ac: a.ac } : null;
    const o = a.ev || (a.ac && plane(a.ac, T)); if (o) map.near(o, a.ev ? 3.4 : 5); else map.fly(VIEWS[a.kind === "siren" ? "israel" : "region"][1]);
  }

  // Trace: sources on the left, posts in the middle, what it did on the right.
  let links = [];
  function trace() {
    const ready = data.events.filter((e) => e.posts[0].t <= T), e = sel?.ev && ready.includes(sel.ev) ? sel.ev : ready.find((e) => e.posts.some((p) => p.act === "alert" && p.t <= T)) || ready[0];
    if (!e) { ui.trace.innerHTML = '<p class="empty">Nothing to trace yet.</p>'; links = []; return; }
    const q = known(e, T), from = [...new Set(e.posts.map((p) => p.src))], short = e.posts.length > 6;
    const why = (p) => { const like = byId.get(p.like); return `<div class="why">${like ? `<small>Matched with ${esc(like.src)}, ${time(like.t)}</small><p>${marked(like, p.words)}</p>` : "<p>Nothing earlier was close enough, so this started a new event.</p>"}${p.act === "change" ? "<p>It shares enough words to look like a repeat, but it says something changed. So it goes in the next update.</p>" : ""}</div>`; };
    if (!e.posts.some((p) => p.id === open)) open = (q.alert || q.change || e.posts[Math.min(1, e.posts.length - 1)]).id;
    ui.trace.innerHTML = `<div class="pick">${ready.map((x) => `<button type="button" data-trace="${x.id}" aria-pressed="${x === e}">${esc(x.area)}</button>`).join("")}</div>
      <div class="flow"><svg aria-hidden="true"></svg><div class="col from"><h6>Sources</h6>${from.map((s, i) => `<div class="src" data-id="s${i}">${esc(s)}</div>`).join("")}</div>
      <div class="col"><h6>${esc(e.name)}: pick a post to see why it matched</h6>${e.posts.map((p) => `<button type="button" class="line${p.t > T ? " later" : ""}${short && !["new", "alert", "change"].includes(p.act) && open !== p.id ? " extra" : ""}" data-id="r${p.id}" data-open="${p.id}" aria-expanded="${open === p.id}"><small><b>${esc(p.src)}</b> ${time(p.t)}</small><span>${marked(p)}</span>${chip(p)}</button>${open === p.id ? why(p) : ""}`).join("")}${short ? `<button type="button" class="more" data-more>Show all ${e.posts.length} posts</button>` : ""}</div>
      <div class="col"><h6>What it did</h6><div class="out${q.alert ? " hot" : ""}" data-id="alert"><b>${q.alert ? "Sent an alert" : "No alert"}</b><p>${q.alert ? `${time(q.alert.t)}, ${data.need} sources inside 25 minutes.` : `It needs ${data.need} sources inside 25 minutes.`}</p></div><div class="out" data-id="next"><b>Goes in the update</b><p>${plural(q.sources, "source")}, listed once.</p></div><div class="out${q.change ? " good" : ""}" data-id="change"><b>${q.change ? "Marked as changed" : "No change yet"}</b><p>${q.change ? time(q.change.t) : "Nobody says it’s over."}</p></div><div class="out" data-id="held"><b>Held back</b><p>${q.held ? plural(q.held, "repeat") : "No repeats"}</p></div></div></div>`;
    links = e.posts.flatMap((p) => { const c = p.id === open ? "on" : p.t > T ? "later" : p.act === "held" ? "off" : ""; return [[`s${from.indexOf(p.src)}`, `r${p.id}`, c], [`r${p.id}`, { alert: "alert", held: "held", change: "change" }[p.act] || "next", c]]; });
    wires();
  }
  function wires() {
    const s = $(".flow svg", ui.trace); if (!s || getComputedStyle(s).display === "none") return;
    const o = s.getBoundingClientRect(), spot = (id, right) => { const b = $(`[data-id="${id}"]`, ui.trace).getBoundingClientRect(); return [(right ? b.right : b.left) - o.left, b.top + b.height / 2 - o.top]; };
    s.innerHTML = [...links].sort((a, b) => (a[2] === "on") - (b[2] === "on")).map(([a, b, c]) => { const [x, y] = spot(a, true), [u, v] = spot(b), m = (u - x) / 2; return `<path class="${c}" d="M${x} ${y}C${x + m} ${y} ${u - m} ${v} ${u} ${v}"/>`; }).join("");
  }

  function paint(force) {
    map.T = T; if (view === "map") map.sel = sel; if (view === "map" || view === "channel") map.draw();
    const P = data.posts.filter((p) => p.t <= T), E = new Set(P.filter((p) => p.ev != null).map((p) => p.ev)), A = alerts.filter((a) => a.t <= T).length, bad = down(T), live = data.live && T >= data.now;
ui.now.textContent = live ? `Live, ${time(T)}` : `${time(T)}${data.recorded ? " ET" : ", replay"}`; ui.range.value = T; ui.range.setAttribute("aria-valuetext", time(T));
    const key = [P.length, A, bad.length, data.now].join(), minute = Math.floor(T / 240); if (key + minute === last && !force) return;
    const fresh = force || !last.startsWith(key); last = key + minute;
    const air = flying(T), n = (f) => air.filter(f).length, kind = (k) => data.events.filter((e) => e.posts[0].t <= T && layerOf(asOf(e, known(e, T))) === k).length, up = n(([, p]) => !p.lost);
const net = data.nets ? data.nets.filter((n) => n.t <= T).at(-1) : data.net;
    ui.badge.textContent = data.recorded ? "REAL RECORDING, NOT LIVE" : data.waiting ? "STARTING" : "LIVE"; ui.badge.classList.toggle("live", !data.recorded && !data.waiting);
    ui.sub.innerHTML = data.waiting ? esc(data.waiting) : `${time(T)}${data.recorded ? " ET" : ""}. ${up} aircraft airborne, ${n(([a, p]) => !p.lost && a.mil)} military.${net ? ` ${internet(net)}.` : ""}${bad.length ? ` <span class="down" title="${esc(bad.map((f) => f.n + (f.why ? ": " + f.why : "")).join(", "))}">${plural(bad.length, "feed")} down: ${esc(bad[0].n)}${bad.length > 1 ? ` and ${bad.length - 1} more` : ""}.</span>` : ""}`;
    const S = new Map(data.events.map((e) => [e, known(e, T)]).filter(([, q]) => q.posts.length)), hit = [...S].filter(([e]) => e.kind !== "other"), sum = (k) => hit.filter(([, q]) => q.kind === k).length, real = P.filter((p) => !p.copy), waves = data.sirens.filter((w) => w.t <= T && w.end > T - 10800);
    const strip = [["Posts read", real.length], ["Sources", new Set(real.map((p) => p.src)).size], ["Strikes reported", sum("strike")], ["Explosions only", sum("blast")], ["Siren towns, 3 h", new Set(waves.flatMap((w) => w.pts.map(String))).size], ["Breaking alerts", alerts.filter((a) => a.t <= T && urgent(a)).length], ["Strong", [...S.values()].filter((q) => q.level === 3).length, "l3"], ["Some", [...S.values()].filter((q) => q.level === 2).length, "l2"], ["Weak", [...S.values()].filter((q) => q.level === 1).length, "l1"], ["Repeats held", P.filter((p) => p.act === "held").length], ["Aircraft", up], ["Poor GPS", n(([a, p]) => !p.lost && a.gps)]].map(([k, v, c]) => `<div${c ? ` class="${c}"` : ""}><dt>${k}</dt><dd>${v.toLocaleString()}</dd></div>`).join("");
    if (ui.counts.innerHTML !== strip) ui.counts.innerHTML = strip;
    const zones = Object.entries({ ...BOXES, "Yemen and Red Sea": [11.5, 20, 38, 50] }).map(([k, b]) => { const L = hit.filter(([e]) => (k === "Iran" ? e.iran : inBox(e, b) && !e.iran)), best = Math.max(0, ...L.map(([, q]) => q.level)), last = L.sort((x, y) => y[1].posts.at(-1).t - x[1].posts.at(-1).t)[0]; return `<button type="button" data-go="${{ Israel: "israel", "Jordan and Syria": "iraq", Iraq: "iraq", Iran: "iran", "Gulf states": "gulf", "Yemen and Red Sea": "yemen" }[k]}"><b>${k}</b><span>${plural(L.length, "place")} · ${air.filter(([, p]) => !p.lost && inBox(p, b)).length} aircraft</span><small>${last ? `${best ? meter(best) : ""} ${esc(last[0].area)} ${time(last[1].posts.at(-1).t)}` : "No reports"}</small></button>`; }).join("");
    if (ui.areas.dataset.now !== zones) { ui.areas.dataset.now = zones; ui.areas.innerHTML = zones; }
    const counts = { lost: n(([, p]) => p.lost), sf: (() => { const S = data.sirens.filter((s) => s.t <= T && s.end > T - 10800), last = Math.max(0, ...S.map((s) => Math.min(T, s.end))); return new Set(S.filter((s) => s.end >= last - 1200).flatMap((s) => s.pts.map(String))).size; })(), heat: T >= data.heat.pass ? data.heat.pts.length : "no pass yet", quakes: data.quakes.filter((q) => q[3] <= T).length, gps: n(([a]) => a.gps) || "", ...Object.fromEntries(["st", "ir", "bl", "si", "ot"].map((k) => [k, kind(k)])) };
    for (const m of "mc") for (const s of ["al", "no", "ne"]) counts[m + s] = n(([a, p]) => !p.lost && (a.mil ? "m" : "c") + a.s === m + s);
    $$("[data-n]", ui.legend).forEach((b) => (b.textContent = counts[b.dataset.n] ?? ""));
    if (view === "trace") { if (fresh) trace(); } else if (view === "channel") { if (fresh) panel(force); } else if (fresh || (tab === "ac" && !sel) || sel?.ac) panel(force === "top" || (fresh && tab !== "ac" && !sel));
  }
  function pick(kind, o, fly) { sel = { [kind]: o }; open = null; if (view === "map" && fly) { const p = kind === "ev" ? o : plane(o, T); if (p) map.near(p, kind === "ev" ? 3.4 : 4.5); } paint("top"); }
  function show(v) { view = v; reading = null; root.dataset.view = v; ui.trace.hidden = v !== "trace"; ui.page.hidden = v !== "setup"; $$("[data-view]", root).forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v)); if (sel?.ac || v === "channel") sel = null; if (v === "setup") { setup(ui.page); return; } if (v !== "trace") { map.moved = false; map.size(); } paint("top"); }

  // Play. When an alert fires, the map goes to it, waits, then pulls back out.
  let raf = 0, then = 0, speed = 1;
  const finished = () => T >= data.now;
  const tick = (n) => {
    const dt = Math.min(100, n - then); then = n;
    if (hush > 0) { hush -= dt; if (hush <= 0 && view === "map") { sel = null; map.fly(VIEWS.region[1], 1400); paint("top"); } }
    else {
      const before = T; T = Math.min(data.now, T + (dt / 1000) * (data.recorded ? 22 : SPAN / 80) * speed); // 22 seconds of the night for each second here
      const hit = alerts.find((a) => (a.kind === "breaking" || a.kind === "siren") && a.t > before && a.t <= T);
      if (hit && view !== "trace") { T = hit.t; hush = 5200 / speed; sel = null; if (hit.ev) map.near(hit.ev, 6); else map.fly(VIEWS.israel[1]); paint("top"); map.sel = hit.ev ? { ev: hit.ev } : null; map.draw(); } else paint();
    }
    if (finished()) control.sync(); else raf = requestAnimationFrame(tick);
  };
  const start = () => { then = performance.now(); raf = requestAnimationFrame(tick); }, stop = () => cancelAnimationFrame(raf);
  const restart = () => { T = data.start; sel = null; hush = 0; map.fly(VIEWS.region[1], 0); paint("top"); };
  if (playback) control = playback(root, ui.play, { start, stop, finished, restart });
  else { let on = false; const sync = () => { if (finished()) on = false; ui.play.textContent = on ? "Pause" : data.recorded ? "Play" : "Play last 3 hours"; }; control = { sync, pause() { on = false; stop(); sync(); } }; ui.play.onclick = () => { if (on) return control.pause(); if (finished()) restart(); on = true; sync(); start(); }; sync(); }
  const pause = () => { hush = 0; control.pause(); };


  ui.legend.innerHTML = LAYERS.map(([k, n, i, c]) => `<label><input type="checkbox" data-k="${k}" checked>${icon(i, COLOR[c])}<span>${n}</span><b data-n="${k}"></b></label>`).join("");
  const layers = (on) => { ui.legend.hidden = !on; ui.layers.setAttribute("aria-pressed", on); map.size(); };
  ui.layers.onclick = () => layers(ui.legend.hidden); if (root.clientWidth > 1180) layers(true);

  const scale = () => {
  ui.range.min = data.start; ui.range.max = data.now;
  const B = Array(90).fill(0); for (const p of data.posts) { if (p.copy) continue; const i = Math.floor(((p.t - data.start) / SPAN) * 90); if (i >= 0 && i < 90) B[i]++; } const top = Math.max(1, ...B), px = (t) => ((t - data.start) / SPAN) * 540;
  ui.bars.innerHTML = B.map((v, i) => (v ? `<rect x="${i * 6}" y="${20 - (18 * v) / top}" width="5" height="${(18 * v) / top}" fill="#5c7488"/>` : "")).join("") + data.feeds.flatMap((f) => f.down.map(([a, b]) => `<rect x="${Math.max(0, px(a))}" y="22.5" width="${Math.max(2, px(b) - Math.max(0, px(a)))}" height="2.5" fill="#d2604f"/>`)).join("") + alerts.filter((a) => urgent(a) || a.kind === "update").map((a) => `<rect x="${px(a.t) - 1}" y="0" width="2.5" height="20" fill="${a.kind === "update" ? "#4da3ff" : "#ff7043"}"/>`).join("");
  };
  scale();

  root.onclick = (ev) => {
    const b = ev.target.closest("button"); if (!b || !root.contains(b)) return; const d = b.dataset;
    if (d.area) { pause(); map.sel = null; map.fly(AREAMAPS[d.area][1]); }
    else if (d.show && view === "channel" && !phone.matches) { pause(); const [k, i] = d.show.split(":"), o = k === "ev" ? data.events.find((e) => e.id === +i) : data.ac[i], p = k === "ev" ? o : plane(o, T); map.sel = { [k]: o }; if (p) map.near(p, 3.4); }
    else if (d.show) { pause(); const [k, i] = d.show.split(":"); if (view !== "map") show("map"); pick(k, k === "ev" ? data.events.find((e) => e.id === +i) : data.ac[i], true); }
    else if (d.trace) { pause(); sel = { ev: data.events.find((e) => e.id === +d.trace) }; open = null; show("trace"); }
    else if (d.open) { pause(); open = +d.open; trace(); $(`[data-open="${open}"]`, ui.trace).focus({ preventScroll: true }); }
    else if ("more" in d) root.setAttribute("data-all", "");
    else if ("allRows" in d) b.textContent = ui.list.classList.toggle("open") ? "Show less" : "Show all";
    else if ("back" in d) { sel = null; paint("top"); }
    else if (d.tab) { pause(); tab = d.tab; sel = null; paint("top"); }
    else if (d.view) { pause(); show(d.view); }
    else if (d.go) { pause(); map.fly(VIEWS[d.go][1]); }
    else if (d.speed) { speed = +d.speed; $$("[data-speed]", root).forEach((x) => x.setAttribute("aria-pressed", x === b)); }
    else if (b === ui.next) { pause(); const a = alerts.find((a) => a.t > T && (a.kind === "breaking" || a.kind === "siren")) || alerts.find((a) => a.kind === "breaking" || a.kind === "siren"); if (a) { T = a.t; sel = null; tab = "hot"; if (view === "trace") show("map"); if (a.ev) map.near(a.ev, 5); else map.fly(VIEWS.israel[1]); paint("top"); if (view === "map") { map.sel = a.ev ? { ev: a.ev } : null; map.draw(); } control.sync(); } }
    else if (d.zoom) { pause(); map.zoom(+d.zoom); }
  };
  ui.legend.onchange = (e) => { const k = e.target.dataset.k; e.target.checked ? map.hide.delete(k) : map.hide.add(k); map.draw(); };
  ui.range.oninput = () => { pause(); T = +ui.range.value; paint(); control.sync(); };
  ui.list.addEventListener("scroll", follow, { passive: true });
  map.onpick = (k, o) => { pause(); if (view === "channel") show("map"); pick(k, o); }; map.onmove = pause;
  // On a web page, scrolling over a list keeps scrolling the page until the list is clicked.
  if (!setup) { ui.trace.onpointerdown = () => ui.trace.classList.add("scrolls"); ui.trace.onpointerleave = (e) => { if (e.pointerType === "mouse") ui.trace.classList.remove("scrolls"); }; ui.side.onpointerdown = () => ui.list.classList.add("scrolls"); ui.side.onpointerleave = (e) => { if (e.pointerType === "mouse") ui.list.classList.remove("scrolls"); }; }
  const watch = new ResizeObserver(() => wires()); watch.observe(root);
  // New data while it's open: keep the person's place, mark what's new, and go to a new breaking event if nobody is busy.
  function refresh(next) {
    const live = T >= data.now, busy = !live || sel || view === "trace" || ui.list.scrollTop > 40, mark = (a) => a.kind + (a.post ? keyOf(a.post) : a.t), was = new Set(alerts.filter(urgent).map(mark)), at = sel && (sel.ev ? keyOf(sel.ev.posts[0]) : sel.ac.n);
    const added = next.posts.filter((p) => !p.copy && !seen.has(keyOf(p)));
    Object.assign(data, next); index(); queue(); scale(); glow.clear(); added.forEach((p) => { seen.add(keyOf(p)); glow.add(keyOf(p)); });
    if (sel) { const o = sel.ev ? data.events.find((e) => e.posts.some((p) => keyOf(p) === at)) : data.ac.find((a) => a.n === at); sel = o ? { [sel.ev ? "ev" : "ac"]: o } : null; }
    if (live) T = data.now; T = Math.max(data.start, T); paint(true); control.sync();
    ui.fresh.hidden = !added.length || !busy; ui.fresh.textContent = `${plural(added.length, "new post")}`;
    const hit = alerts.findLast((a) => urgent(a) && a.kind !== "story" && !was.has(mark(a))); if (hit && !busy && view === "map") hit.ev ? map.near(hit.ev, 3.6) : map.fly(VIEWS.israel[1]);
    return added.length;
  }
  ui.fresh.onclick = () => { ui.fresh.hidden = true; T = data.now; sel = null; if (view === "trace") show("map"); map.fly(VIEWS.region[1]); paint("top"); control.sync(); };
  geo.later?.then(() => { map.key = ""; map.draw(); });
  root.dataset.view = view; paint("top"); document.fonts?.ready.then(() => { map.key = ""; map.draw(); });
  return { show, refresh, stop() { pause(); watch.disconnect(); eye.disconnect(); } };
}

// Draws one picture for a Discord post and returns it as JPEG data.
export async function picture(geo, source, want) {
  const data = { ...source, start: source.now - source.span * 60, events: source.events.map((e) => ({ ...e, posts: source.posts.filter((p) => p.ev === e.id) })) }, t = data.now, c = document.createElement("canvas"), time = (v) => new Date(v * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  await Promise.all([document.fonts?.ready, geo.later]);
  {
    const known = (e) => { const n = (k) => new Set(e.posts.filter((p) => p.type === k).map((p) => p.src)).size; return { posts: e.posts, sources: n("news") + n("channel"), change: e.posts.find((p) => p.act === "change") }; }, ev = data.events.find((e) => e.id === want.ev), ac = want.ac && data.ac.find((a) => a.n === want.ac);
    const air = data.ac.map((a) => [a, plane(a, t)]).filter(([, p]) => p && !p.lost), W = 1200, H = 750, block = [16, 16, 16 + Math.max(330, want.title.length * 13 + 40), 84];
    new WorldMap(c, geo, data, { still: true, width: W, height: H, T: t, known, time, sel: ev ? { ev } : ac ? { ac } : null, box: want.box, pad: () => [96, 20, 24, 20], blocked: () => [block] });
    const g = c.getContext("2d"); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = "#0f161ef5"; g.strokeStyle = "#2a3844"; g.beginPath(); g.roundRect(block[0], block[1], block[2] - 16, 68, 5); g.fill(); g.stroke();
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; g.font = "650 21px Inter,system-ui,sans-serif"; g.fillText(want.title, 32, 46); g.fillStyle = "#9bacba"; g.font = "400 14px Inter,system-ui,sans-serif"; g.fillText(`${time(t)}. ${air.length} aircraft airborne, ${air.filter(([a]) => a.mil).length} military.`, 32, 69);
  }
  return c.toDataURL("image/jpeg", 0.86).split(",")[1];
}
