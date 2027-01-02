import { COLOR, VIEWS, WorldMap, colorOf, km, layerOf, plane } from "./map.js";

const $ = (s, el) => el.querySelector(s), $$ = (s, el) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ZONE = "America/New_York";
const low = (s) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)); // keeps "GPS"
const internet = (net) => `Iran’s internet is ${net.pct < 95 ? `down ${100 - net.pct}% from` : "about the same as"} the day before`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ACT = { new: "New event", adds: "New source", held: "Repeat, held back", alert: "Alert sent", change: "Changed" };
const SIDE = { al: "Allied", no: "Non-allied", ne: "Other" };
const KIND = { strike: "Strike reported", blast: "Explosions heard only", alert: "Sirens or interceptions reported", other: "Ships, energy or flights" };
const USE = { kept: "Used", older: "Older", old: "Too old" };
const STRENGTH = ["", "Weak, channels only", "Some, 1 or 2 news outlets", "Strong, 3 or more news outlets"];
const LAYERS = [["mal", "Allied military", "jet", "al"], ["mno", "Non-allied military", "alert", "no"], ["mne", "Other military", "jet", "ne"], ["cal", "Allied civilian", "liner", "al"], ["cno", "Non-allied civilian", "liner", "no"], ["cne", "Other civilian", "liner", "civ"], ["lost", "Last known position", "lost", "civ"], ["trails", "Flight trails", "trail", "civ"], ["st", "Strike reported in Iran", "full", "st"], ["ir", "Strike reported elsewhere", "full", "ir"], ["bl", "Explosions heard only", "open", "bl"], ["si", "Sirens or intercepts reported", "open", "si"], ["sf", "Siren feed, Israel", "dot", "si"], ["heat", "New satellite heat", "square", "heat"], ["quakes", "Earthquake, last 24 h", "quake", "quake"], ["gps", "Poor GPS signal", "ring", "gps"], ["ot", "Ships, energy and flights", "full", "ot"]];
const JET = "M9 1.5 10.4 6l6 5.4-4.9-.3.6 3.4L9 13.2l-3.1 1.3.6-3.4-4.9.3L7.6 6z", LINER = "M9 2.5 9.9 5v3l5.1 3v1.3L9.9 11l-.3 3 1.8 1.5v.9L9 15.8l-2.4.6v-.9L8.4 14l-.3-3L3 12.3V11l5.1-3V5z", MARK = "M1 5V1h4M13 1h4v4M17 13v4h-4M5 17H1v-4";
const icon = (k, c) => { const fill = `fill="${c}"`, line = `fill="none" stroke="${c}"`; return `<svg viewBox="0 0 18 18" aria-hidden="true">${{ jet: `<path d="${JET}" ${fill}/>`, alert: `<path d="${JET}" ${fill}/><circle cx="9" cy="9" r="8.2" ${line}/>`, liner: `<path d="${LINER}" ${fill}/>`, lost: `<path d="${JET}" ${line} stroke-dasharray="2 1.5"/>`, trail: `<path d="M2 15Q8 13 16 3" ${line} stroke-width="2"/>`, ship: `<path d="M9 2l3 4v9H6V6z" ${fill}/>`, full: `<path d="M9 4.5 13.5 9 9 13.5 4.5 9z" ${fill}/><path d="${MARK}" ${line}/>`, open: `<path d="M9 4.5 13.5 9 9 13.5 4.5 9z${MARK}" ${line} stroke-width="1.3"/>`, dot: `<circle cx="9" cy="9" r="7" ${fill} opacity=".25"/><circle cx="9" cy="9" r="2.5" ${fill}/>`, square: `<path d="M5 5h8v8H5z" ${fill}/>`, quake: `<path d="M1 9h4l2-6 3 12 2-6h5" ${line} stroke-width="1.5"/>`, ring: `<circle cx="9" cy="9" r="6" ${line} stroke-width="1.5"/>` }[k]}</svg>`; };
const WORDS = [[/\b(booms?|blasts?|explosions?)\b/i, "blast"], [/\bsirens?\b/i, "siren"], [/\bdrones?\b/i, "drone"]];
const stem = (w) => { w = w.toLowerCase(); for (const [r, s] of WORDS) if (r.test(w)) return s; return w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w; };
const marked = (p, words = p.words) => p.txt.split(/([^\w'’-]+)/).map((w) => (words.includes(stem(w)) ? `<mark>${esc(w)}</mark>` : esc(w))).join("");

const read = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error("No data"); return r.json(); };
export const loadMap = (base) => read(new URL("map.json", base));

const layout = (o) => `
  <header class="top"><div class="title"><b>${o.name}</b><span class="badge" data-m="badge"></span><p data-m="sub"></p></div>
    <nav class="switch" aria-label="View"><button type="button" data-view="map" aria-pressed="true">Map</button><button type="button" data-view="channel" aria-pressed="false">Discord posts</button><button type="button" data-view="trace" aria-pressed="false">Sources</button>${o.setup ? '<button type="button" data-view="setup" aria-pressed="false">Setup</button>' : ""}</nav></header>
  <div class="mon-stage">
    <div class="legend" data-m="legend" hidden></div>
    <div class="mapbox"><canvas data-m="map" aria-label="Map of events, aircraft and signals"></canvas></div>
    <aside class="side" data-m="side"><div class="tabs" role="tablist" aria-label="Details">${[["feed", "Live feed"], ["ac", "Aircraft"], ["events", "Strikes"]].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}">${n}</button>`).join("")}</div><button type="button" class="newpill" data-m="fresh" hidden></button><div class="list" data-m="list" role="tabpanel" tabindex="0"></div><button type="button" class="all" data-all-rows>Show all</button></aside>
    <div class="trace" data-m="trace" hidden></div>
    <div class="page" data-m="page" hidden></div>
  </div>
  <footer class="dock"><div class="views" role="group" aria-label="Go to an area"><button type="button" data-m="layers" aria-pressed="false">Layers</button>${Object.entries(VIEWS).map(([k, [n]]) => `<button type="button" data-go="${k}">${n}</button>`).join("")}<button type="button" data-zoom="1.6" aria-label="Zoom in">+</button><button type="button" data-zoom=".625" aria-label="Zoom out">−</button></div>
    <div class="clock"><button type="button" data-m="play">Play</button><div><svg data-m="bars" viewBox="0 0 540 26" preserveAspectRatio="none" aria-hidden="true"></svg><input data-m="range" type="range" step="1" aria-label="Time"></div><b data-m="now"></b></div></footer>`;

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
    sel = null, tab = "feed", view = "map", open = null, last = "", control, hush = 0;

  // What was known about an event at time t. Strength counts who reported it, not whether it is true.
  const known = (e, t) => {
    const posts = e.posts.filter((p) => p.t <= t), count = (k) => new Set(posts.filter((p) => p.type === k).map((p) => p.src)).size, news = count("news"), channels = count("channel");
    return { posts, news, channels, sources: news + channels, level: news >= 3 ? 3 : news ? 2 : 1, alert: posts.find((p) => p.act === "alert"), change: posts.find((p) => p.act === "change"), held: posts.filter((p) => p.act === "held").length };
  };
  const border = [...geo.land.find((l) => l.n === "Iran").r].sort((a, b) => b.length - a.length)[0], inIran = (p) => { let hit = false; for (let i = 0, j = border.length - 1; i < border.length; j = i++) { const [x1, y1] = border[i], [x2, y2] = border[j]; if (y1 > p.la !== y2 > p.la && p.lo < ((x2 - x1) * (p.la - y1)) / (y2 - y1) + x1) hit = !hit; } return hit; };
  const down = (t) => data.feeds.filter((f) => f.down.some(([a, b]) => t >= a && t <= b));
  const flying = (t) => data.ac.map((a) => [a, plane(a, t)]).filter(([, p]) => p);
  const place = (p) => { let best = null; for (const c of geo.cities) { const d = km(p, { la: c[1], lo: c[2] }); if (!best || d < best[0]) best = [d, c]; } const [d, c] = best, a = Math.atan2((p.lo - c[2]) * Math.cos((c[1] * Math.PI) / 180), p.la - c[1]) * 180 / Math.PI; return d < 12 ? `over ${c[0]}` : `${Math.round(d)} km ${["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(((a + 360) % 360) / 45) % 8]} of ${c[0]}`; };
  const around = (s) => (s.ev ? flying(T).filter(([a, p]) => km(p, s.ev) < 160 && !map.hide.has((a.mil ? "m" : "c") + a.s)).sort((x, y) => y[0].mil - x[0].mil || km(x[1], s.ev) - km(y[1], s.ev)).slice(0, 4).map(([a, p]) => ({ ...p, n: a.n, d: km(p, s.ev) }))
    : (() => { const p = plane(s.ac, T); return p ? data.events.filter((e) => e.posts[0].t <= T).map((e) => ({ la: e.la, lo: e.lo, n: e.area + ", " + low(e.name), d: km(p, e) })).filter((r) => r.d < 400).sort((a, b) => a.d - b.d).slice(0, 3) : []; })());
  const map = new WorldMap(ui.map, geo, data, { T, known, time, around, pad: () => [14, 14, 14, 14] });

  // Alerts, worded and triggered like the real ones.
  const alerts = [];
  function queue() {
  alerts.length = 0;
  for (const e of data.events) alerts.push({ t: e.posts[0].t, kind: "first", ev: e });
  for (const p of data.posts.filter((p) => p.act === "alert")) { const e = data.events.find((e) => e.id === p.ev); alerts.push({ t: p.t, kind: "breaking", ev: e, post: p }); }
  const t = data.now; if (!data.events.length && !data.ac.length) return;
  alerts.push({ t, kind: "update" }, { t, kind: "digest" }, { t, kind: "tracker" });
  for (const a of data.ac.filter((a) => a.s === "no").sort((a, b) => b.mil - a.mil).slice(0, 5)) { const p = plane(a, t); if (p && !p.lost) alerts.push({ t, kind: "aircraft", ac: a }); }
  const gone = data.ac.filter((a) => a.s === "no" && plane(a, t)?.lost); if (gone.length) alerts.push({ t, kind: "lost", gone });
  for (let i = alerts.length; i--; ) if (alerts[i].t < data.start) alerts.splice(i, 1);
  alerts.sort((a, b) => a.t - b.t);
  }
  queue();
  const names = (list) => (list.length > 6 ? list.slice(0, 6).join(", ") + ` and ${list.length - 6} more` : list.join(", "));
  const BOXES = { Israel: [29.5, 33.3, 34.2, 35.7], "Jordan and Syria": [29.3, 37, 35.8, 41], Iraq: [30, 37.2, 41, 45.4], Iran: null, "Gulf states": [24, 27.1, 48, 58] };
  const inBox = (p, b) => (b ? p.la >= b[0] && p.la <= b[1] && p.lo >= b[2] && p.lo <= b[3] : inIran(p));
  const jump = (e) => `<button type="button" data-show="ev:${e.id}">${esc(e.area)}</button>`;
  const head = (i, c, text) => `<h5>${icon(i, c)}${text}</h5>`;
  const seenBy = (q) => `${q.news} news, ${plural(q.channels, "channel")}`;
  const AREAMAPS = Object.values(VIEWS).map(([n, b], i) => [i ? n : "Region overview", b]);
  function sections(a) {
    const t = a.t, all = data.events.map((e) => [e, known(e, t)]).filter(([, q]) => q.posts.length).sort((x, y) => y[1].posts.at(-1).t - x[1].posts.at(-1).t), air = flying(t).filter(([, p]) => !p.lost), before = flying(data.start).filter(([, p]) => !p.lost), bad = down(t);
    if (a.kind === "update") {
      const sirens = data.sirens.filter((s) => s.t <= t), kinds = (k) => all.filter(([e]) => e.kind === k).length, mil = air.filter(([p]) => p.mil).sort(([x], [y]) => (y.s === "no") - (x.s === "no")), non = air.filter(([p]) => p.s === "no");
      const lead = all.flatMap(([e, q]) => { const p = q.posts.findLast((p) => p.type === "news") || q.posts.at(-1); return p ? [[e, q, p]] : []; }).filter(([, , p], i, L) => L.findIndex((x) => x[2].txt === p.txt) === i).slice(0, 10), top = [...all].sort((x, y) => y[1].sources - x[1].sources);
      const jammed = air.filter(([x]) => x.gps).length;
      return (!data.feeds.some((f) => f.n === "Tzeva Adom") ? "" : head("dot", COLOR.si, "Sirens") + `<p>${sirens.length ? `${new Set(sirens.flatMap((s) => s.pts.map(String))).size} places. Latest ${time(Math.min(t, Math.max(...sirens.map((s) => s.end))))}. Areas: ${[...new Set([...sirens].sort((a, b) => b.end - a.end).flatMap((s) => Object.keys(s.areas || {})))].slice(0, 8).join(", ")}.` : "None since the last update."}</p>`) +
        head("trail", COLOR.al, "New reports, newest first") + `<ul class="news">${lead.map(([e, q, p]) => `<li>${link(p, `<b>${esc(p.txt)}</b>`)}<small>${esc(p.src)} · ${time(p.t)} · ${q.sources > 1 ? `similar report from ${q.sources} sources` : "single source"}</small></li>`).join("") || "<li>Nothing new.</li>"}</ul>` +
        head("full", COLOR.st, "Reported strikes and explosions") + `<p>${plural(kinds("strike"), "strike")} reported, ${kinds("blast")} explosions heard only, ${kinds("alert")} with sirens or interceptions, ${kinds("other")} other. Most reported: ${top.slice(0, 4).map(([e]) => jump(e)).join(", ")}. Details are in the tracker below.</p>` +
        head("liner", COLOR.al, "Aircraft") + `<p><b>${air.length} airborne</b>, ${mil.length} military. Non-allied: <b>${non.length}</b></p><p class="areas">${Object.entries(BOXES).map(([n, b]) => { const c = air.filter(([, p]) => inBox(p, b)).length, d = c - before.filter(([, p]) => inBox(p, b)).length; return `<span>${n} <b>${c}</b>${d && data.recorded ? ` (${d > 0 ? "+" : "−"}${Math.abs(d)})` : ""}</span>`; }).join("")}</p><ul class="planes">${mil.slice(0, 8).map(([x, p]) => `<li>${icon("jet", COLOR[x.s])}<span><button type="button" data-show="ac:${data.ac.indexOf(x)}">${esc(x.n)}</button> ${esc(x.type)}, ${p.alt.toLocaleString()} ft, ${esc(place(p))}</span></li>`).join("")}</ul>` +
        head("quake", COLOR.quake, "Other signals") + `<ul class="dots">${(() => { const net = data.nets ? data.nets.at(-1) : data.net; return net ? `<li>${internet(net)}</li>` : ""; })()}${data.heat.pts.length ? `<li>Satellite heat: ${data.heat.pts.length} new spots, last pass ${time(data.heat.pass)}. Fires and gas flares look the same.</li>` : ""}<li>Earthquakes: ${data.quakes.filter((q) => q[3] < t).map((q) => `M${q[2].toFixed(1)} at ${time(q[3])}`).join(", ") || "none"}</li>${jammed ? `<li>${jammed} planes sending poor GPS, possible jamming</li>` : ""}</ul>` +
        `<small class="end">Automated, check sources. Feeds: ${["news", "channel", "aircraft"].map((k) => [k, data.feeds.filter((f) => f.type === k)]).filter(([, f]) => f.length).map(([k, f]) => `${{ news: "news", channel: "channels", aircraft: "aircraft" }[k]} ${f.filter((x) => !bad.includes(x)).length}/${f.length}`).join(" · ")}${bad.length ? ` · down: ${esc(bad.map((f) => f.n).join(", "))}` : ""}</small>`;
    }
    if (a.kind === "digest") {
      const items = all.filter(([, q]) => q.channels).map(([e, q]) => { const c = q.posts.filter((p) => p.type === "channel"), p = c.at(-1); return { e, p, also: [...new Set(c.map((x) => x.src))].filter((n) => n !== p.src) }; }).sort((x, y) => y.p.t - x.p.t), G = [["Strikes and explosions", ["strike", "blast"], "full", COLOR.st], ["Sirens and air defense", ["alert"], "open", COLOR.si], ["Ships, energy and flights", ["other"], "full", COLOR.ot]];
      return `<p class="soft">Unverified. ${data.posts.filter((p) => p.act === "held" && p.t <= t).length} repeats held back.</p>` + G.map(([n, k, i, c]) => [n, c, i, items.filter((x) => k.includes(x.e.kind))]).filter((g) => g[3].length).map(([n, c, i, L]) => head(i, c, n) + L.slice(0, 7).map((x) => `<div class="said"><small><b>${time(x.p.t)}</b> · ${esc(x.p.src)}</small><p>${esc(x.p.txt)}</p>${x.also.length ? `<small>Also posted by ${esc(names(x.also))}</small>` : ""}</div>`).join("")).join("");
    }
    if (a.kind === "tracker") {
      const changed = all.filter(([, q]) => q.change), line = ([e, q]) => `<div class="said"><p>${jump(e)} ${esc(low(e.name))} · ${seenBy(q)}</p><small>${e.tags?.length ? `Mentions ${esc(e.tags.join(", "))} · ` : ""}${time(q.posts[0].t)}${q.posts.length > 1 ? " to " + time(q.posts.at(-1).t) : ""}</small></div>`;
      return '<p class="soft">City or area level. Strength counts who reports it, not whether it’s true.</p>' + (changed.length ? head("open", "#5fd6a4", "Changed since the last tracker") + changed.map(([e, q]) => `<div class="said"><p>${esc(q.change.txt)}</p><small>${jump(e)} · ${esc(q.change.src)} · ${time(q.change.t)}</small></div>`).join("") : "") +
        [3, 2, 1].map((l) => [l, STRENGTH[l]]).map(([l, n]) => [n, all.filter(([, q]) => q.level === l && !q.change)]).filter(([, L]) => L.length).map(([n, L]) => `<h5>${n}</h5>` + L.map(line).join("")).join("");
    }
    if (a.kind === "aircraft") {
      const x = a.ac, p = plane(x, t), dms = (v, [u, d]) => { const n = Math.abs(v), g = Math.floor(n), m = Math.floor((n - g) * 60); return `${g}°${String(m).padStart(2, "0")}'${v < 0 ? d : u}`; }, near = data.events.filter((e) => e.posts[0].t <= t).map((e) => [km(p, e), e]).sort((m, n) => m[0] - n[0]).slice(0, 3);
      return `<h5>Aircraft</h5><p>${esc(x.type)}<br>Callsign ${esc(x.n)}, flagged military</p><h5>Last reported position</h5><p>${dms(p.la, "NS")} ${dms(p.lo, "EW")}<br><b>${esc(place(p))}</b><br>${p.alt.toLocaleString()} ft, heading ${Math.round((p.h + 360) % 360)}°</p><h5>Linked to anything?</h5><p>No public report ties this aircraft to an event. Tracking data can’t show what it did.</p><h5>Nearest events</h5><ul class="dots">${near.map(([d, e]) => `<li>${jump(e)}, ${Math.round(d)} km away. ${esc(e.name)}, first post ${time(e.posts[0].t)}</li>`).join("")}</ul>`;
    }
    if (a.kind === "lost") return `<ul class="dots">${a.gone.map((x) => { const p = plane(x, x.lost); return `<li><b>${esc(x.n)}</b>, ${SIDE[x.s].toLowerCase()} ${esc(x.type.toLowerCase())}. Last seen ${time(x.lost)}, ${esc(place(p))}.</li>`; }).join("")}</ul><small class="end">It may have landed, left coverage or switched off its tracker.</small>`;
    if (a.kind === "first") {
      // One post per event. It keeps itself up to date as more sources report.
      const q = known(a.ev, T), p = q.posts.at(-1) || a.ev.posts[0], older = q.posts.slice(0, -1).reverse().slice(0, 3);
      return `<p class="big">${link(p, esc(p.txt))}</p><p><small>${esc(p.src)} · ${time(p.t)}</small></p><p class="tally">${[...new Set(q.posts.map((x) => x.src))].map((n) => `<i title="${esc(n)}"></i>`).join("")}<span><b>${plural(q.sources, "source")}</b>${q.posts.length > 1 ? ` since ${time(a.t)}` : ", first report"}</span></p>${older.length ? `<ul class="older">${older.map((x) => `<li><time>${time(x.t)}</time> ${esc(x.txt)}</li>`).join("")}</ul>` : ""}<p class="could">Could affect: ${esc(a.ev.could)}</p>`;
    }
    const q = known(a.ev, t), who = [...new Set(q.posts.map((p) => p.src))];
    return `<p class="soft">${"Widely reported now. Still unverified."}</p><h5>${icon("full", COLOR.st)}${plural(who.length, "source")} reporting</h5><p class="big">${esc(a.post.txt)}</p><p><small>${esc(a.post.src)} · ${time(a.t)} · first post ${time(q.posts[0].t)}</small></p><p class="could">Could affect: ${esc(a.ev.could)}</p><small>${esc(names(who))}</small>`;
  }
  const TITLE = { first: (a) => { const q = known(a.ev, T); return `${q.change ? "Changed" : "New"}: ${esc(a.ev.area)}, ${esc(low(a.ev.name))}`; }, update: (a) => `${data.recorded ? "Update" : "Latest update"}, ${time(a.t)}`, digest: () => "Channel digest", tracker: () => "Event tracker", aircraft: (a) => `Non-allied aircraft: ${esc(a.ac.n)}`, lost: () => "Signal lost", breaking: (a) => `Breaking: ${esc(a.ev.area)}` };
  const actions = (a) => (a.ev ? `<footer><button type="button" data-show="ev:${a.ev.id}">Show on map</button><button type="button" data-trace="${a.ev.id}">Trace it back</button></footer>` : a.ac ? `<footer><button type="button" data-show="ac:${data.ac.indexOf(a.ac)}">Show on map</button></footer>` : "");
  // A short card for the side panel, and the full post for the channel.
  function card(a, i) {
    const short = a.kind === "update" || a.kind === "digest" || a.kind === "tracker", E = short && data.events.filter((e) => e.posts[0].t <= a.t);
    const body = a.kind === "update" ? `<p>${plural(E.length, "event")}, ${E.filter((e) => known(e, a.t).change).length} changed. ${flying(a.t).filter(([, p]) => !p.lost).length} aircraft in the air.</p>` : a.kind === "digest" ? `<p>${data.posts.filter((p) => p.type === "channel" && p.t <= a.t).length} channel posts, grouped and with repeats removed.</p>` : a.kind === "tracker" ? "<p>Every event, what changed, and how well each one is sourced.</p>" : sections(a);
    return `<article class="card ${a.kind}${a.kind === "first" && known(a.ev, T).change ? " changed" : ""}${a.ev && a.ev.posts.some((p) => glow.has(keyOf(p))) ? " glow" : ""}"><header><b>${TITLE[a.kind](a)}</b><time>${time(a.t)}</time></header>${body}${(a.ev && a.kind !== "first") || a.ac ? `<canvas class="pic" data-pic="${i}" role="img" aria-label="Map for this alert"></canvas>` : ""}${short ? `<footer><button type="button" data-read="${i}">Read it</button></footer>` : actions(a)}</article>`;
  }
  function message(a, i, first) {
    const maps = a.kind === "first" ? "" : a.kind === "update" ? `<canvas class="pic chart" data-pic="${i}" data-chart role="img" aria-label="Timeline of who reported each event"></canvas><div class="maps">${AREAMAPS.map(([n], m) => `<button type="button" data-area="${m}"><canvas class="pic" data-pic="${i}" data-map="${m}"></canvas><span>${n}</span></button>`).join("")}</div>` : a.ev || a.ac ? `<canvas class="pic tall" data-pic="${i}" role="img" aria-label="Map for this alert"></canvas>` : "";
    return `<article class="msg" data-msg="${i}">${first ? `<div class="from"><i class="face">${icon("full", COLOR.st)}</i><b>${NAME}</b><span>APP</span><time>${data.recorded ? "Jan 1" : "Today"} at ${time(a.t)}</time></div>` : ""}<div class="card ${a.kind}${a.kind === "first" && known(a.ev, T).change ? " changed" : ""}"><header><b>${TITLE[a.kind](a)}</b></header>${sections(a)}${maps}${actions(a)}</div></article>`;
  }
  function pictures() {
    for (const c of $$("[data-pic]", ui.list)) { const a = alerts[c.dataset.pic]; if ("chart" in c.dataset) { timeline(c, data, a.t, time); continue; } if (c.dataset.map) { new WorldMap(c, geo, data, { still: true, T: a.t, known, time, box: AREAMAPS[c.dataset.map][1] }); continue; } const o = a.ev || (a.ac && plane(a.ac, a.t)), d = a.ev ? 3 : 4; new WorldMap(c, geo, data, { still: true, T: a.t, known, time, sel: a.ev ? { ev: a.ev } : a.ac ? { ac: a.ac } : null, box: o ? [o.la - d * 0.5, o.la + d * 0.5, o.lo - d, o.lo + d] : [13, 37.5, 31, 59] }); }
  }

  const chip = (p) => (ACT[p.act] ? `<span class="chip ${p.act}">${ACT[p.act]}</span>` : "");
  const link = (p, text) => (/^https?:\/\//.test(p.url || "") ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text);
  const voice = (p) => { const m = p.src.match(/^(.*?) \((.*)\)$/); return `<span><b>${esc(m ? m[1] : p.src)}</b> ${esc(m ? m[2] : p.type)}</span>`; };
  const post = (p) => `<div class="post${glow.has(keyOf(p)) ? " glow" : ""}"><div>${voice(p)}<time>${time(p.t)}</time></div><p>${link(p, marked(p))}</p>${chip(p)}</div>`;
  const near = (s) => { const r = around(s); return r.length ? `<h6>Nearby</h6><ul>${r.map((x) => `<li>${esc(x.n)}, ${Math.round(x.d)} km</li>`).join("")}</ul><small>Distance only. Nearby does not mean connected.</small>` : ""; };
  function detail() {
    const back = '<button type="button" class="back" data-back>← Back</button>';
    if (sel.ev) {
      const e = sel.ev, q = known(e, T); if (!q.posts.length) return `${back}<h4>${esc(e.area)}</h4><p>Nobody has reported this yet at ${time(T)}.</p>`;
      return `${back}<h4>${esc(e.area)}</h4><p class="sub">${esc(e.name)}</p><dl><dt>Could affect</dt><dd class="could">${esc(e.could)}</dd><dt>Report</dt><dd>${KIND[e.kind]}</dd>${e.tags?.length ? `<dt>Mentions</dt><dd>${esc(e.tags.join(", "))}</dd>` : ""}<dt>Strength</dt><dd>${STRENGTH[q.level]}</dd><dt>Sources</dt><dd>${q.news} news, ${plural(q.channels, "channel")}</dd><dt>First post</dt><dd>${time(q.posts[0].t)}</dd><dt>Alert</dt><dd>${q.alert ? "Sent " + time(q.alert.t) : "Not sent"}</dd>${q.change ? `<dt>Changed</dt><dd class="good">${time(q.change.t)}</dd>` : ""}<dt>Marker</dt><dd>${e.la.toFixed(2)}, ${e.lo.toFixed(2)}, center of the area</dd></dl><button type="button" class="go" data-trace="${e.id}">Trace it back</button>${near(sel)}<h6>Posts, newest first</h6>${[...q.posts].reverse().map(post).join("")}<small class="end">From headlines and posts, not verified. The marker is the city center, not the exact place.</small>`;
    }
    const a = sel.ac, p = plane(a, T); if (!p) return `${back}<h4>${esc(a.n)}</h4><p>Not in the air at ${time(T)}.</p>`;
    return `${back}<h4>${esc(a.n)}</h4><p class="sub">${esc(a.type || "Type not sent")}</p><dl><dt>Side</dt><dd>${SIDE[a.s]}, ${a.mil ? "military" : "civilian"}${a.from ? ", " + esc(a.from) : ""}</dd><dt>${p.lost ? "Last seen" : "Position"}</dt><dd>${p.lost ? time(p.seen) + ", " : ""}${esc(place(p))}</dd><dt>Height</dt><dd>${p.alt ? p.alt.toLocaleString() + " ft" : "Not sent"}</dd></dl>${p.lost ? "<p>It may have landed, left coverage or switched off its tracker.</p>" : ""}${a.raw?.length ? `<h6>What each feed said</h6><table><tr><th>Feed</th><th>Age</th><th>Height</th><th></th></tr>${a.raw.map((r) => `<tr class="${r.use}"><td>${esc(r.feed)}</td><td>${r.age} s</td><td>${r.alt.toLocaleString()}</td><td>${USE[r.use]}</td></tr>`).join("")}</table><small>The newest position is used. Anything over two minutes old is ignored.</small>` : ""}${near(sel)}`;
  }
  const dot = (c, hollow) => `<i style="border-color:${c};${hollow ? "" : `background:${c}`}"></i>`;
  function panel(force) {
    $$("[data-tab]", root).forEach((b) => b.setAttribute("aria-selected", !sel && b.dataset.tab === tab));
    const y = ui.list.scrollTop;
    if (view === "channel") {
      // Like a chat: oldest first, and new posts arrive at the bottom.
      const A = alerts.map((a, i) => [a, i]).filter(([a]) => a.t <= T), stay = ui.list.scrollHeight - y - ui.list.clientHeight > 60 && !force;
      ui.list.innerHTML = `<p class="hello"><b># alerts</b>${data.recorded ? "What the app sends to Discord for this recording." : "The last 3 hours, as they read on Discord."} Each event gets one post that updates itself.</p>` + A.map(([a, i], n) => message(a, i, !n || a.t - A[n - 1][0].t > 300)).join("") + (A.length ? "" : `<p class="empty">Nothing yet. Press Play.</p>`);
      pictures();
      const at = A.length && A.findLastIndex(([a], n) => !n || a.t - A[n - 1][0].t > 300), newest = A.length && $(`[data-msg="${A[at][1]}"]`, ui.list);
      ui.list.scrollTop = stay || !newest ? y : newest.offsetTop - 8; follow();
      return;
    }
    if (sel) ui.list.innerHTML = `<div class="detail">${detail()}</div>`;
    else if (tab === "feed") ui.list.innerHTML = data.posts.filter((p) => p.t <= T && !p.copy).reverse().slice(0, 120).map((p) => (p.ev == null ? post(p) : `<button type="button" class="post${glow.has(keyOf(p)) ? " glow" : ""}" data-show="ev:${p.ev}"><div>${voice(p)}<time>${time(p.t)}</time></div><p>${esc(p.txt)}</p></button>`)).join("") || `<p class="empty">${data.waiting ? "Checking the news now. This takes up to half a minute." : "No posts in the last 3 hours."}</p>`;
    else if (tab === "events") {
      const E = data.events.map((e) => [e, known(e, T)]).filter(([, q]) => q.posts.length).sort((a, b) => b[1].sources - a[1].sources), rowOf = ([e, q]) => `<button type="button" class="row" data-show="ev:${e.id}">${dot(colorOf(e), e.kind !== "strike" && e.kind !== "other")}<span><b>${esc(e.area)}</b><small>${e.kind === "other" ? esc(e.name) : KIND[e.kind]}, ${q.news ? plural(q.news, "outlet") : "unconfirmed"}, ${time(q.posts[0].t)}${q.posts.length > 1 ? " to " + time(q.posts.at(-1).t) : ""}${e.tags?.length ? `<br>Mentions ${esc(e.tags.join(", "))}` : ""}</small></span></button>`, other = E.filter(([e]) => e.kind === "other");
      ui.list.innerHTML = E.filter(([e]) => e.kind !== "other").map(rowOf).join("") + (other.length ? `<h6 class="split">Ships, energy and flights</h6>${other.map(rowOf).join("")}` : "") || '<p class="empty">Nothing to list right now.</p>';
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
    const o = a.ev || (a.ac && plane(a.ac, T)); if (o) map.near(o, a.ev ? 3.4 : 5); else map.fly(VIEWS.region[1]);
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
    const air = flying(T), n = (f) => air.filter(f).length, kind = (k) => data.events.filter((e) => layerOf(e) === k && e.posts[0].t <= T).length, up = n(([, p]) => !p.lost);
const net = data.nets ? data.nets.filter((n) => n.t <= T).at(-1) : data.net;
    ui.badge.textContent = data.recorded ? "RECORDED" : data.waiting ? "STARTING" : "LIVE"; ui.badge.classList.toggle("live", !data.recorded && !data.waiting);
    ui.sub.innerHTML = data.waiting ? esc(data.waiting) : `${time(T)}${data.recorded ? " ET" : ""}. ${up} aircraft airborne, ${n(([a, p]) => !p.lost && a.mil)} military.${net ? ` ${internet(net)}.` : ""}${bad.length ? ` <span class="down" title="${esc(bad.map((f) => f.n + (f.why ? ": " + f.why : "")).join(", "))}">${plural(bad.length, "feed")} down: ${esc(bad[0].n)}${bad.length > 1 ? ` and ${bad.length - 1} more` : ""}.</span>` : ""}`;
    const counts = { lost: n(([, p]) => p.lost), sf: (() => { const S = data.sirens.filter((s) => s.t <= T && s.end > T - 10800), last = Math.max(0, ...S.map((s) => Math.min(T, s.end))); return new Set(S.filter((s) => s.end >= last - 1200).flatMap((s) => s.pts.map(String))).size; })(), heat: T >= data.heat.pass ? data.heat.pts.length : "no pass yet", quakes: data.quakes.filter((q) => q[3] <= T).length, gps: n(([a]) => a.gps) || "", ...Object.fromEntries(["st", "ir", "bl", "si", "ot"].map((k) => [k, kind(k)])) };
    for (const m of "mc") for (const s of ["al", "no", "ne"]) counts[m + s] = n(([a, p]) => !p.lost && (a.mil ? "m" : "c") + a.s === m + s);
    $$("[data-n]", ui.legend).forEach((b) => (b.textContent = counts[b.dataset.n] ?? ""));
    if (view === "trace") { if (fresh) trace(); } else if (view === "channel") { if (fresh) panel(force); } else if (fresh || (tab === "ac" && !sel) || sel?.ac) panel(force === "top" || (fresh && tab !== "ac" && !sel));
  }
  function pick(kind, o, fly) { sel = { [kind]: o }; open = null; if (view === "map" && fly) { const p = kind === "ev" ? o : plane(o, T); if (p) map.near(p, kind === "ev" ? 3.4 : 4.5); } paint("top"); }
  function show(v) { view = v; reading = null; root.dataset.view = v; ui.trace.hidden = v !== "trace"; ui.page.hidden = v !== "setup"; $$("[data-view]", root).forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v)); if (sel?.ac || v === "channel") sel = null; if (v === "setup") { setup(ui.page); return; } if (v !== "trace") { map.moved = false; map.size(); } paint("top"); }

  // Play. When an alert fires, the map goes to it, waits, then pulls back out.
  let raf = 0, then = 0;
  const finished = () => T >= data.now;
  const tick = (n) => {
    const dt = Math.min(100, n - then); then = n;
    if (hush > 0) { hush -= dt; if (hush <= 0 && view === "map") { sel = null; map.fly(VIEWS.region[1], 1400); paint("top"); } }
    else {
      const before = T; T = Math.min(data.now, T + (dt / 1000) * (SPAN / 80));
      const hit = alerts.find((a) => a.kind === "breaking" && a.t > before && a.t <= T);
      if (hit && view !== "trace") { T = hit.t; hush = 5200; sel = null; map.near(hit.ev, 3.6); paint("top"); map.sel = { ev: hit.ev }; map.draw(); } else paint();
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
  ui.layers.onclick = () => layers(ui.legend.hidden); if (setup && root.clientWidth > 1180) layers(true);

  const scale = () => {
  ui.range.min = data.start; ui.range.max = data.now;
  const B = Array(90).fill(0); for (const p of data.posts) { if (p.copy) continue; const i = Math.floor(((p.t - data.start) / SPAN) * 90); if (i >= 0 && i < 90) B[i]++; } const top = Math.max(1, ...B), px = (t) => ((t - data.start) / SPAN) * 540;
  ui.bars.innerHTML = B.map((v, i) => (v ? `<rect x="${i * 6}" y="${20 - (18 * v) / top}" width="5" height="${(18 * v) / top}" fill="#5c7488"/>` : "")).join("") + data.feeds.flatMap((f) => f.down.map(([a, b]) => `<rect x="${Math.max(0, px(a))}" y="22.5" width="${Math.max(2, px(b) - Math.max(0, px(a)))}" height="2.5" fill="#d2604f"/>`)).join("") + alerts.filter((a) => a.kind === "breaking" || a.kind === "update" || (a.kind === "first" && a.ev.kind === "strike")).map((a) => `<rect x="${px(a.t) - 1}" y="0" width="2.5" height="20" fill="${a.kind === "update" ? "#4da3ff" : "#ff7043"}"/>`).join("");
  };
  scale();

  root.onclick = (ev) => {
    const b = ev.target.closest("button"); if (!b || !root.contains(b)) return; const d = b.dataset;
    if (d.read) { pause(); show("channel"); const m = $(`[data-msg="${d.read}"]`, ui.list); ui.list.scrollTop = m.offsetTop - 8; }
    else if (d.area) { pause(); map.sel = null; map.fly(AREAMAPS[d.area][1]); }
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
    const live = T >= data.now, busy = !live || sel || view === "trace" || ui.list.scrollTop > 40, was = new Set(alerts.filter((a) => a.kind === "breaking").map((a) => a.ev.posts[0].txt)), at = sel && (sel.ev ? keyOf(sel.ev.posts[0]) : sel.ac.n);
    const added = next.posts.filter((p) => !p.copy && !seen.has(keyOf(p)));
    Object.assign(data, next); index(); queue(); scale(); glow.clear(); added.forEach((p) => { seen.add(keyOf(p)); glow.add(keyOf(p)); });
    if (sel) { const o = sel.ev ? data.events.find((e) => e.posts.some((p) => keyOf(p) === at)) : data.ac.find((a) => a.n === at); sel = o ? { [sel.ev ? "ev" : "ac"]: o } : null; }
    if (live) T = data.now; T = Math.max(data.start, T); paint(true); control.sync();
    ui.fresh.hidden = !added.length || !busy; ui.fresh.textContent = `${plural(added.length, "new post")}`;
    const hit = alerts.find((a) => a.kind === "breaking" && !was.has(a.ev.posts[0].txt)); if (hit && !busy && view === "map") map.near(hit.ev, 3.6);
    return added.length;
  }
  ui.fresh.onclick = () => { ui.fresh.hidden = true; T = data.now; sel = null; tab = "feed"; if (view === "trace") show("map"); map.fly(VIEWS.region[1]); paint("top"); control.sync(); };
  root.dataset.view = view; paint("top"); document.fonts?.ready.then(() => { map.key = ""; map.draw(); });
  return { show, refresh, stop() { pause(); watch.disconnect(); } };
}

// A chart of who reported each event, and when. One row per event, one dot per post.
export function timeline(canvas, data, t, time, title = "Who reported what, and when") {
  const W = canvas.width && canvas.dataset.size ? +canvas.dataset.size : canvas.clientWidth, E = data.events.filter((e) => e.posts.some((p) => p.t <= t && p.t >= data.now - data.span * 60)).sort((a, b) => b.posts.filter((p) => p.t <= t).at(-1).t - a.posts.filter((p) => p.t <= t).at(-1).t).slice(0, 10);
  if (!W) return;
  const big = W > 700, row = big ? 42 : 25, top = big ? 84 : 42, left = big ? 320 : 168, H = top + E.length * row + (big ? 84 : 46), R = 2, g = canvas.getContext("2d"), f = (n, w = 400) => `${w} ${big ? n * 1.7 : n}px Inter,system-ui,sans-serif`, from = data.now - data.span * 60, x = (v) => left + ((v - from) / (t - from || 1)) * (W - left - (big ? 34 : 16));
  canvas.width = W * R; canvas.height = H * R; canvas.style.height = H + "px"; g.scale(R, R); g.fillStyle = "#0b1118"; g.fillRect(0, 0, W, H); g.textBaseline = "middle";
  g.fillStyle = "#fff"; g.font = f(13, 650); g.fillText(title, big ? 26 : 12, big ? 38 : 20);
  g.font = f(12); for (let h = Math.ceil(from / 1800) * 1800; h <= t; h += 1800) { if ((h / 1800) % (big ? 1 : 2)) continue; g.strokeStyle = "#1f2b36"; g.beginPath(); g.moveTo(x(h), top - 6); g.lineTo(x(h), H - (big ? 78 : 42)); g.stroke(); g.fillStyle = "#8b9ba8"; g.textAlign = "center"; if (x(h) < W - 30) g.fillText(time(h).replace(/ [AP]M/, ""), x(h), H - (big ? 58 : 31)); }
  E.forEach((e, i) => {
    const y = top + i * row + row / 2, P = e.posts.filter((p) => p.t <= t && p.t >= from), since = e.posts[0].t < from ? left : x(P[0].t); g.textAlign = "left"; g.fillStyle = "#e3eaf0"; g.font = f(12.5, 600); g.fillText(e.area, big ? 26 : 12, y, left - 30);
    g.strokeStyle = "#33424f"; g.lineWidth = big ? 3 : 2; g.beginPath(); g.moveTo(since, y); g.lineTo(x(P.at(-1).t), y); g.stroke();
    for (const p of P) { const r = big ? 7 : 4.5; g.fillStyle = { news: COLOR.al, channel: COLOR.civ }[p.type]; if (p.act === "change") g.fillStyle = "#5fd6a4"; g.beginPath(); if (p.act === "alert") { g.fillStyle = COLOR.st; const d = r * 1.5; g.moveTo(x(p.t), y - d); g.lineTo(x(p.t) + d, y); g.lineTo(x(p.t), y + d); g.lineTo(x(p.t) - d, y); } else g.arc(x(p.t), y, r, 0, 7); g.fill(); }
  });
  g.font = f(12); let k = big ? 26 : 12; for (const [c, n] of [[COLOR.al, "News"], [COLOR.civ, "Channel"], [COLOR.st, "Widely reported"], ["#5fd6a4", "Changed"]]) { const y = H - (big ? 24 : 13); g.fillStyle = c; g.beginPath(); g.arc(k + 5, y, big ? 7 : 4.5, 0, 7); g.fill(); g.fillStyle = "#a9b9c6"; g.textAlign = "left"; g.fillText(n, k + (big ? 20 : 15), y); k += g.measureText(n).width + (big ? 54 : 34); }
}

// Draws one picture for a Discord post and returns it as JPEG data.
export async function picture(geo, source, want) {
  const data = { ...source, start: source.now - source.span * 60, events: source.events.map((e) => ({ ...e, posts: source.posts.filter((p) => p.ev === e.id) })) }, t = data.now, c = document.createElement("canvas"), time = (v) => new Date(v * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  await document.fonts?.ready;
  if (want.kind === "timeline") { c.dataset.size = 1200; c.width = 1; timeline(c, data, t, time, want.title); }
  else {
    const known = (e) => { const n = (k) => new Set(e.posts.filter((p) => p.type === k).map((p) => p.src)).size; return { posts: e.posts, sources: n("news") + n("channel"), change: e.posts.find((p) => p.act === "change") }; }, ev = data.events.find((e) => e.id === want.ev);
    const air = data.ac.map((a) => [a, plane(a, t)]).filter(([, p]) => p && !p.lost), W = 1200, H = 750, block = [16, 16, 16 + Math.max(330, want.title.length * 13 + 40), 84];
    new WorldMap(c, geo, data, { still: true, width: W, height: H, T: t, known, time, sel: ev ? { ev } : null, box: want.box, pad: () => [96, 20, 24, 20], blocked: () => [block] });
    const g = c.getContext("2d"); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = "#0f161ef5"; g.strokeStyle = "#2a3844"; g.beginPath(); g.roundRect(block[0], block[1], block[2] - 16, 68, 5); g.fill(); g.stroke();
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; g.font = "650 21px Inter,system-ui,sans-serif"; g.fillText(want.title, 32, 46); g.fillStyle = "#9bacba"; g.font = "400 14px Inter,system-ui,sans-serif"; g.fillText(`${time(t)}. ${air.length} aircraft airborne, ${air.filter(([a]) => a.mil).length} military.`, 32, 69);
  }
  return c.toDataURL("image/jpeg", 0.86).split(",")[1];
}
