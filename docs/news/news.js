import { LEVEL, PLANE, VIEWS, WorldMap, plane, unpack } from "./map.js";

// A summary of one real recording: which source reported on which place, and when. It holds no post text and no links.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const WINDOW = 1500, AGAIN = 3600, NEED = 3, FULL = 1800; // seconds
export const RANK = ["", "Weak", "Some", "Strong"];
const MEANS = ["", "Channels or small sites only", "1 or 2 news outlets", "3 or more news outlets"];
const KIND = ["Small site", "Public channel", "News outlet"];

// What was known about a place by time t. It counts who reported, not whether it’s true.
export function tally(rows, sources, t) {
  const seen = [new Set(), new Set(), new Set()];
  let n = 0, last = 0;
  for (const [at, s] of rows) { if (at > t) break; seen[sources[s][1]].add(s); last = at; n++; }
  const [small, channels, news] = seen.map((x) => x.size);
  return { n, last, small, channels, news, sources: small + channels + news, level: news >= 3 ? 3 : news ? 2 : 1 };
}
// Three sources on one place inside 25 minutes is breaking. The same place can break again after an hour.
export function findAlerts(byPlace, sources) {
  return byPlace.flatMap((rows, place) => {
    const out = rows.length ? [{ t: rows[0][0], kind: "new", place, who: [rows[0][1]] }] : [];
    let last = -Infinity;
    rows.forEach(([t], i) => {
      const who = [...new Set(rows.slice(0, i + 1).filter(([at, s]) => at > t - WINDOW && sources[s][1] > 0).map(([, s]) => s))];
      if (who.length >= NEED && t - last > AGAIN) { out.push({ t, kind: "breaking", place, who }); last = t; }
    });
    return out;
  }).sort((a, b) => a.t - b.t);
}

const layout = `
  <header class="top"><div class="title"><b>Watchfloor</b><span class="badge">Real recording, not live</span><p data-m="sub"></p></div>
    <nav class="switch" aria-label="View"><button type="button" data-view="map" aria-pressed="true">Map</button><button type="button" data-view="alerts" aria-pressed="false">Alerts</button></nav></header>
  <dl class="counts" data-m="counts"></dl>
  <div class="stage"><div class="mapbox"><canvas data-m="map" aria-label="Map of places in the news and civilian flights"></canvas><div class="legend" data-m="legend" hidden></div></div>
    <aside class="side"><div class="tabs" role="tablist" aria-label="Details">${[["hot", "Breaking"], ["rank", "Validity"], ["feed", "Live feed"]].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}">${n}</button>`).join("")}</div><div class="list" data-m="list" role="tabpanel" tabindex="0"></div></aside></div>
  <footer class="dock"><div class="views" role="group" aria-label="Go to an area"><button type="button" data-m="layers" aria-pressed="false">Layers</button>${Object.entries(VIEWS).map(([k, [n]]) => `<button type="button" data-go="${k}">${n}</button>`).join("")}<button type="button" data-zoom="1.6" aria-label="Zoom in">+</button><button type="button" data-zoom=".625" aria-label="Zoom out">−</button></div>
    <div class="clock"><button type="button" class="play" data-m="play">Play</button><button type="button" data-m="next">Next alert</button><span class="speed" role="group" aria-label="Speed">${[1, 2, 4].map((n) => `<button type="button" data-speed="${n}" aria-pressed="${n === 1}">${n}×</button>`).join("")}</span><div><svg data-m="bars" viewBox="0 0 540 26" preserveAspectRatio="none" aria-hidden="true"></svg><input data-m="range" type="range" step="1" aria-label="Time"></div><b data-m="now"></b></div></footer>`;

export async function initNews(host, { playback }) {
  const base = import.meta.url, get = async (f) => { const r = await fetch(new URL(f, base)); if (!r.ok) throw new Error(f); return r.json(); };
  const room = host.attachShadow({ mode: "open" }), root = document.createElement("div"), style = document.createElement("link");
  style.rel = "stylesheet"; style.href = new URL("news.css", base);
  const styled = new Promise((ok, no) => { style.onload = ok; style.onerror = no; });
  room.append(style);
  const [geo, data] = await Promise.all([get("map.json"), get("summary.json"), styled]);
  root.className = "mon"; root.innerHTML = layout; room.append(root);
  const $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)], ui = Object.fromEntries($$("[data-m]").map((e) => [e.dataset.m, e])), phone = matchMedia("(max-width: 820px)");

  const SPAN = data.span * 60, START = data.now - SPAN, byPlace = data.places.map(() => []);
  for (const r of data.reports) if (r[2] >= 0) byPlace[r[2]].push(r);
  const time = (t) => new Date(t * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  const known = (i, t) => tally(byPlace[i], data.sources, t), all = findAlerts(byPlace, data.sources).filter((a) => a.t >= START);
  const posts = [...all, ...[3, 2, 1, 0].map((n) => ({ t: data.now - n * FULL, kind: "full" }))].sort((a, b) => a.t - b.t);
  let T = data.now - 2400, sel = -1, tab = "hot", view = "map", hush = 0, speed = 1, last = "", control, raf = 0, then = 0;
  const map = new WorldMap(ui.map, geo, data, { T, known, time, sel: -1, pad: () => [14, 14, 14, 14] });

  const meter = (l) => `<span class="meter l${l}"><i></i><i></i><i></i>${RANK[l]}</span>`;
  const by = (q) => [q.news ? many(q.news, "news outlet") : "", q.channels ? many(q.channels, "channel") : "", q.small ? many(q.small, "small site") : ""].filter(Boolean).join(", ");
  const label = (s) => data.sources[s][0] || KIND[data.sources[s][1]];
  const who = (list) => { const named = [...new Set(list.filter((s) => data.sources[s][0]).map(label))], rest = list.filter((s) => !data.sources[s][0] && data.sources[s][1] === 1).length; return esc([...named, rest ? many(rest, "public channel") : ""].filter(Boolean).join(", ")); };
  const climbs = (i) => { const out = []; let level = 0; for (const [t] of byPlace[i]) { if (t > T) break; const n = known(i, t).level; if (n > level) out.push(`${RANK[(level = n)]} ${time(t)}`); } return out; };
  const line = (a) => (a.kind === "breaking" ? `${a.who.length} sources inside 25 minutes: ${who(a.who)}` : `First report, from a ${KIND[data.sources[a.who[0]][1]].toLowerCase()}`);
  const row = (a) => { const q = known(a.place, T); return `<button type="button" class="post" style="--tone:${LEVEL[q.level]}" data-place="${a.place}"><div><b><em>${a.kind === "breaking" ? "Breaking" : "New"}</em>${esc(data.places[a.place][0])}</b><time>${time(a.t)}</time></div><p>${line(a)}</p><small>${meter(q.level)} ${by(q)}</small></button>`; };
  const ranked = () => data.places.map((p, i) => [i, known(i, T)]).filter(([, q]) => q.n).sort(([, a], [, b]) => b.level - a.level || b.news * 3 + b.channels - a.news * 3 - a.channels);

  function detail() {
    const q = known(sel, T), name = esc(data.places[sel][0]), rows = byPlace[sel].filter(([t]) => t <= T).reverse();
    return `<div class="detail"><button type="button" class="back" data-back>← Back</button><h4>${name}</h4><p>${meter(q.level)} ${MEANS[q.level]}</p><dl><dt>Reports</dt><dd>${q.n}</dd><dt>Sources</dt><dd>${by(q)}</dd><dt>Latest</dt><dd>${time(q.last)}</dd><dt>Ranking</dt><dd>${climbs(sel).join(", ")}</dd></dl><h6>Who reported, newest first</h6>${rows.slice(0, 40).map(([t, s]) => `<div class="line"><span>${esc(label(s))}</span><time>${time(t)}</time></div>`).join("")}<small>This counts who reported, not whether it’s true.</small></div>`;
  }
  function message(a, i) {
    const head = (t) => `<article class="msg" data-i="${i}"><div class="from"><i></i><b>Watchfloor</b><span>APP</span><time>${time(a.t)}</time></div><div class="card"><h5>${t}</h5>`;
    if (a.kind === "full") {
      const P = data.places.map((p, n) => [n, known(n, a.t)]).filter(([, q]) => q.n), up = P.filter(([n, q]) => { const was = known(n, a.t - FULL); return was.n && q.level > was.level; }), top = [...P].sort(([, x], [, y]) => y.level - x.level || y.sources - x.sources).slice(0, 6);
      return `${head(`Full update, ${time(a.t)}`)}<p>${many(new Set(data.reports.filter((r) => r[0] <= a.t).map((r) => r[3])).size, "report")} on ${many(P.length, "place")} so far.</p>${up.length ? `<h6>Moved up</h6><p>${up.map(([n, q]) => `${esc(data.places[n][0])}, now ${RANK[q.level].toLowerCase()}`).join(". ")}.</p>` : ""}<h6>Best sourced</h6>${top.map(([n, q]) => `<div class="line"><span>${esc(data.places[n][0])}</span>${meter(q.level)}</div>`).join("")}<canvas data-pic="${i}" role="img" aria-label="Map at ${time(a.t)}"></canvas></div></article>`;
    }
    const q = known(a.place, a.t);
    return `${head(`${a.kind === "breaking" ? "Breaking" : "New"}: ${esc(data.places[a.place][0])}`)}<p>${line(a)}</p><p>${meter(q.level)} ${by(q)}</p><canvas data-pic="${i}" role="img" aria-label="Map of ${esc(data.places[a.place][0])}"></canvas></div></article>`;
  }
  const eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting) { eye.unobserve(e.target); const a = posts[e.target.dataset.pic], p = data.places[a.place]; new WorldMap(e.target, geo, data, { still: true, T: a.t, known, time, sel: a.place ?? -1, box: p ? [p[1] - 1.5, p[1] + 1.5, p[2] - 3, p[2] + 3] : VIEWS.region[1] }); } }, { root: ui.list, rootMargin: "300px" });

  function panel(top) {
    const y = ui.list.scrollTop;
    $$("[data-tab]").forEach((b) => b.setAttribute("aria-selected", sel < 0 && b.dataset.tab === tab));
    if (view === "alerts") {
      // Like a chat: oldest first, new ones at the bottom. Only new messages are added.
      const A = posts.map((a, i) => [a, i]).filter(([a]) => a.t <= T);
      if (top || ui.list.querySelectorAll(".msg").length > A.length || !$(".msg")) { eye.disconnect(); ui.list.innerHTML = ""; }
      const have = ui.list.querySelectorAll(".msg").length, add = A.slice(have);
      if (add.length) { ui.list.insertAdjacentHTML("beforeend", add.map(([a, i]) => message(a, i)).join("")); ui.list.querySelectorAll("canvas").forEach((c) => c.width === 300 && eye.observe(c)); const m = top ? [...ui.list.querySelectorAll(".msg")].findLast((e) => posts[e.dataset.i].kind === "breaking") : ui.list.lastElementChild; if (m) ui.list.scrollTop = m.offsetTop - 8; }
      return;
    }
    if (sel >= 0) ui.list.innerHTML = detail();
    else if (tab === "hot") ui.list.innerHTML = all.filter((a) => a.t <= T).reverse().map(row).join("") || '<p class="empty">Nothing yet. Press Play.</p>';
    else if (tab === "feed") ui.list.innerHTML = data.reports.filter((r) => r[0] <= T).reverse().slice(0, 120).map(([t, s, p]) => `<${p < 0 ? "div" : `button type="button" data-place="${p}"`} class="line feed"><span><b>${esc(label(s))}</b>${p < 0 ? "No single place" : esc(data.places[p][0])}</span><time>${time(t)}</time></${p < 0 ? "div" : "button"}>`).join("");
    else {
      const R = ranked(), most = Math.max(1, ...R.map(([, q]) => q.sources));
      ui.list.innerHTML = `<p class="key">Ranked by who reports it, not whether it’s true.<br><span><i class="n"></i>News outlets</span><span><i class="c"></i>Channels</span><span><i class="s"></i>Small sites</span></p>` + [3, 2, 1].map((l) => [l, R.filter(([, q]) => q.level === l)]).filter(([, L]) => L.length).map(([l, L]) => `<h6>${meter(l)} ${MEANS[l]}<b>${L.length}</b></h6>` + L.map(([i, q]) => `<button type="button" class="post" style="--tone:${LEVEL[l]}" data-place="${i}"><div><b>${esc(data.places[i][0])}</b><time>${time(q.last)}</time></div><span class="bar" aria-hidden="true">${[["n", q.news], ["c", q.channels], ["s", q.small]].map(([k, n]) => `<i class="${k}" style="width:${(100 * n) / most}%"></i>`).join("")}</span><small>${by(q)}</small>${climbs(i).length > 1 ? `<small class="up">Moved up: ${climbs(i).join(", ")}</small>` : ""}</button>`).join("")).join("");
    }
    ui.list.scrollTop = top ? 0 : y;
  }
  function paint(top) {
    map.T = T; map.sel = sel; map.draw();
    ui.now.textContent = `${time(T)} ET`; ui.range.value = T; ui.range.setAttribute("aria-valuetext", `${time(T)} ET`);
    const R = data.reports.filter((r) => r[0] <= T), key = [R.length, Math.floor(T / 60)].join(); if (key === last && !top) return; last = key;
    const P = data.places.map((p, i) => known(i, T)).filter((q) => q.n), level = (l) => P.filter((q) => q.level === l).length;
    ui.sub.textContent = `${time(T)} ET. ${data.flights.filter((f) => plane(f, T)).length} civilian flights in the air.`;
    ui.counts.innerHTML = [["Reports read", new Set(R.map((r) => r[3])).size], ["Sources", new Set(R.map((r) => r[1])).size], ["Places", P.length], ["Strong", level(3), 3], ["Some", level(2), 2], ["Weak", level(1), 1]].map(([k, v, l]) => `<div${l ? ` class="l${l}"` : ""}><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    if (sel >= 0 && !known(sel, T).n) sel = -1;
    panel(top);
  }

  // Play. When something breaks, the map goes to it, waits, then pulls back out.
  const finished = () => T >= data.now, stop = () => cancelAnimationFrame(raf);
  const tick = (n) => {
    const dt = Math.min(100, n - then); then = n;
    if (hush > 0) { hush -= dt; if (hush <= 0) { sel = -1; map.fly(VIEWS.region[1], 1400); } map.draw(); }
    else {
      const was = T; T = Math.min(data.now, T + (dt / 1000) * 22 * speed); // 22 seconds of the evening for each second here
      const hit = all.find((a) => a.kind === "breaking" && a.t > was && a.t <= T);
      if (hit) { T = hit.t; hush = 5200 / speed; const [, la, lo] = data.places[hit.place]; map.near({ la, lo }, 6); paint(); map.sel = hit.place; } else paint();
    }
    finished() ? control.sync() : (raf = requestAnimationFrame(tick));
  };
  control = playback(root, ui.play, { start() { then = performance.now(); raf = requestAnimationFrame(tick); }, stop, finished, restart() { T = START; sel = -1; hush = 0; map.fly(VIEWS.region[1], 0); paint(true); } });
  const pause = () => { hush = 0; control.pause(); };
  function open(i) { pause(); if (view !== "map") show("map"); sel = i; const [, la, lo] = data.places[i]; map.near({ la, lo }, 5); paint(true); $("[data-back]")?.focus({ preventScroll: true }); }
  function show(v) { view = v; sel = -1; root.dataset.view = v; $$("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v)); map.size(); paint(true); }

  const ring = (c) => `<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.4" fill="${c}"/><circle cx="9" cy="9" r="7" fill="none" stroke="${c}"/></svg>`;
  ui.legend.innerHTML = [["l3", "Strong", LEVEL[3]], ["l2", "Some", LEVEL[2]], ["l1", "Weak", LEVEL[1]], ["air", "Civilian flights", PLANE]].map(([k, n, c]) => `<label><input type="checkbox" data-k="${k}" checked>${ring(c)}<span>${n}</span></label>`).join("");
  ui.legend.onchange = (e) => { map.hide[e.target.checked ? "delete" : "add"](e.target.dataset.k); map.draw(); };
  ui.range.min = START; ui.range.max = data.now; ui.range.oninput = () => { pause(); T = +ui.range.value; paint(); control.sync(); };
  const B = Array(90).fill(0); for (const r of data.reports) { const i = Math.floor(((r[0] - START) / SPAN) * 90); if (i >= 0 && i < 90) B[i]++; } const high = Math.max(...B);
  ui.bars.innerHTML = B.map((v, i) => `<rect x="${i * 6}" y="${22 - (18 * v) / high}" width="5" height="${(18 * v) / high}" fill="#5c7488"/>`).join("") + all.filter((a) => a.kind === "breaking").map((a) => `<rect x="${((a.t - START) / SPAN) * 540 - 1}" y="0" width="2" height="22" fill="#b6cbe0"/>`).join("");
  root.onclick = (ev) => {
    const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.place) open(+d.place);
    else if ("back" in d) { sel = -1; paint(true); }
    else if (d.tab) { pause(); tab = d.tab; sel = -1; paint(true); }
    else if (d.view) { pause(); show(d.view); }
    else if (d.go) { pause(); map.fly(VIEWS[d.go][1]); }
    else if (d.zoom) { pause(); map.zoom(+d.zoom); }
    else if (d.speed) { speed = +d.speed; $$("[data-speed]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }
    else if (b === ui.layers) { ui.legend.hidden = !ui.legend.hidden; b.setAttribute("aria-pressed", !ui.legend.hidden); }
    else if (b === ui.next) { pause(); const H = all.filter((a) => a.kind === "breaking"), a = H.find((a) => a.t > T) || H[0]; T = a.t; sel = -1; tab = "hot"; const [, la, lo] = data.places[a.place]; map.near({ la, lo }, 5); paint(true); map.sel = a.place; map.draw(); control.sync(); }
  };
  root.onkeydown = (e) => { if (e.key === "Escape" && sel >= 0) { sel = -1; paint(true); } };
  map.onpick = (k, i) => open(i); map.onmove = pause;
  // On a page, scrolling over a list keeps scrolling the page until the list is clicked.
  const side = $(".side"); side.onpointerdown = () => ui.list.classList.add("scrolls"); side.onpointerleave = (e) => { if (e.pointerType === "mouse") ui.list.classList.remove("scrolls"); };
  root.dataset.view = view; paint(true);
  get("detail.json").then((d) => { geo.more = unpack(d); map.key = ""; map.draw(); }).catch(() => {});
}
